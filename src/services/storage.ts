import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';
import {
  ScanResult,
  ScanHistoryItem,
  ChatSession,
  ChatSessionMessage,
} from '@/types';
import { encryptText, decryptText } from '@/utils/appCrypto';

const SCAN_HISTORY_KEY = '@acnoryx_scan_history';
const SCAN_RESULTS_KEY = '@acnoryx_scan_results';
const SETTINGS_KEY = '@acnoryx_settings';
const CHAT_SESSIONS_KEY = '@acnoryx_chat_sessions';
const CHAT_DIR = `${RNFS.DocumentDirectoryPath}/chat_sessions`;
const MAX_STORED_SCANS = 100;
const MAX_STORED_SESSIONS = 50;
const SESSIONS_PAGE_SIZE = 30;

export const scanStorage = {
  async saveResult(result: ScanResult): Promise<void> {
    // Save full result
    const resultsRaw = await AsyncStorage.getItem(SCAN_RESULTS_KEY);
    let results: Record<string, ScanResult> = {};
    try {
      results = resultsRaw ? JSON.parse(resultsRaw) : {};
    } catch {
      results = {};
    }
    results[result.id] = result;

    // Prune old results if over limit
    const keys = Object.keys(results);
    if (keys.length > MAX_STORED_SCANS) {
      const sorted = keys.sort(
        (a, b) => results[a].timestamp - results[b].timestamp,
      );
      const toRemove = sorted.slice(0, keys.length - MAX_STORED_SCANS);
      toRemove.forEach(k => delete results[k]);
    }

    await AsyncStorage.setItem(SCAN_RESULTS_KEY, JSON.stringify(results));

    // Save history item
    const historyRaw = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
    let history: ScanHistoryItem[] = [];
    try {
      history = historyRaw ? JSON.parse(historyRaw) : [];
    } catch {
      history = [];
    }
    const historyItem: ScanHistoryItem = {
      id: result.id,
      timestamp: result.timestamp,
      thumbnailUri: result.thumbnailUri,
      topAcneType: result.average.length > 0 ? result.average[0].type : '',
      topAcnePercent: result.average.length > 0 ? result.average[0].percent : 0,
      totalDetections: result.details.length,
    };
    history.unshift(historyItem);
    if (history.length > MAX_STORED_SCANS) {
      history.splice(MAX_STORED_SCANS);
    }
    await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(history));
  },

  async getHistory(): Promise<ScanHistoryItem[]> {
    try {
      const raw = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  async getResult(id: string): Promise<ScanResult | null> {
    try {
      const raw = await AsyncStorage.getItem(SCAN_RESULTS_KEY);
      if (!raw) return null;
      const results = JSON.parse(raw);
      return results[id] || null;
    } catch {
      return null;
    }
  },

  async deleteResult(id: string): Promise<void> {
    // Remove from results
    const resultsRaw = await AsyncStorage.getItem(SCAN_RESULTS_KEY);
    if (resultsRaw) {
      try {
        const results = JSON.parse(resultsRaw);
        delete results[id];
        await AsyncStorage.setItem(SCAN_RESULTS_KEY, JSON.stringify(results));
      } catch {
        // Corrupted results store; remove entirely to prevent repeated failures.
        await AsyncStorage.removeItem(SCAN_RESULTS_KEY);
      }
    }
    // Remove from history
    const historyRaw = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
    if (historyRaw) {
      try {
        const history: ScanHistoryItem[] = JSON.parse(historyRaw);
        const filtered = history.filter(item => item.id !== id);
        await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(filtered));
      } catch {
        await AsyncStorage.removeItem(SCAN_HISTORY_KEY);
      }
    }
  },

  async clearAll(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(SCAN_HISTORY_KEY),
      AsyncStorage.removeItem(SCAN_RESULTS_KEY),
    ]);
  },
};

export const settingsStorage = {
  async save(settings: Record<string, any>): Promise<void> {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  },

  async load(): Promise<Record<string, any> | null> {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  async get<T>(key: string, defaultValue: T): Promise<T> {
    const raw = await AsyncStorage.getItem(`${SETTINGS_KEY}_${key}`);
    return raw ? JSON.parse(raw) : defaultValue;
  },

  async set<T>(key: string, value: T): Promise<void> {
    await AsyncStorage.setItem(`${SETTINGS_KEY}_${key}`, JSON.stringify(value));
  },

  async clearAll(): Promise<void> {
    const allKeys = await AsyncStorage.getAllKeys();
    const settingsKeys = allKeys.filter(k => k.startsWith(SETTINGS_KEY));
    if (settingsKeys.length > 0) {
      await Promise.all(settingsKeys.map(k => AsyncStorage.removeItem(k)));
    }
  },
};

export const chatStorage = {
  async _ensureDir(): Promise<void> {
    if (!(await RNFS.exists(CHAT_DIR))) {
      await RNFS.mkdir(CHAT_DIR);
    }
  },

  async getSessions(
    page = 0,
    pageSize = SESSIONS_PAGE_SIZE,
  ): Promise<{ sessions: ChatSession[]; hasMore: boolean }> {
    try {
      const raw = await AsyncStorage.getItem(CHAT_SESSIONS_KEY);
      const all: ChatSession[] = raw ? JSON.parse(decryptText(raw)) : [];
      const start = page * pageSize;
      const sliced = all.slice(start, start + pageSize);
      return { sessions: sliced, hasMore: start + pageSize < all.length };
    } catch {
      return { sessions: [], hasMore: false };
    }
  },

  async _getAllSessions(): Promise<ChatSession[]> {
    try {
      const raw = await AsyncStorage.getItem(CHAT_SESSIONS_KEY);
      return raw ? JSON.parse(decryptText(raw)) : [];
    } catch {
      return [];
    }
  },

  async saveSession(
    sessionId: string,
    messages: ChatSessionMessage[],
  ): Promise<void> {
    if (messages.length === 0) return;

    const firstUserMsg = messages.find(m => m.role === 'user');
    const lastMsg = messages[messages.length - 1];
    const title = firstUserMsg ? firstUserMsg.content.slice(0, 80) : 'Chat';
    const session: ChatSession = {
      id: sessionId,
      title,
      lastMessage:
        lastMsg.role === 'assistant'
          ? lastMsg.content.slice(0, 100)
          : lastMsg.content.slice(0, 100),
      timestamp: lastMsg.timestamp,
      messageCount: messages.filter(m => m.role !== 'system').length,
    };

    // Save messages as individual encrypted file
    await this._ensureDir();
    const filePath = `${CHAT_DIR}/${sessionId}.enc`;
    await RNFS.writeFile(
      filePath,
      encryptText(JSON.stringify(messages)),
      'utf8',
    );

    // Update sessions index
    const sessions = await this._getAllSessions();
    const idx = sessions.findIndex(s => s.id === sessionId);
    if (idx >= 0) {
      sessions[idx] = session;
    } else {
      sessions.unshift(session);
    }
    // Prune old sessions
    if (sessions.length > MAX_STORED_SESSIONS) {
      const removed = sessions.splice(MAX_STORED_SESSIONS);
      await Promise.all(
        removed.map(async s => {
          const fp = `${CHAT_DIR}/${s.id}.enc`;
          if (await RNFS.exists(fp)) {
            await RNFS.unlink(fp);
          }
        }),
      );
    }
    await AsyncStorage.setItem(
      CHAT_SESSIONS_KEY,
      encryptText(JSON.stringify(sessions)),
    );
  },

  async getMessages(sessionId: string): Promise<ChatSessionMessage[]> {
    try {
      const filePath = `${CHAT_DIR}/${sessionId}.enc`;
      if (await RNFS.exists(filePath)) {
        const raw = await RNFS.readFile(filePath, 'utf8');
        return JSON.parse(decryptText(raw));
      }
      // Fallback: try legacy AsyncStorage key
      const legacyKey = `@acnoryx_chat_msg_${sessionId}`;
      const legacy = await AsyncStorage.getItem(legacyKey);
      if (legacy) {
        const messages = JSON.parse(decryptText(legacy));
        // Migrate to file
        await this._ensureDir();
        await RNFS.writeFile(
          `${CHAT_DIR}/${sessionId}.enc`,
          encryptText(JSON.stringify(messages)),
          'utf8',
        );
        await AsyncStorage.removeItem(legacyKey);
        return messages;
      }
      return [];
    } catch {
      return [];
    }
  },

  async deleteSession(sessionId: string): Promise<void> {
    const filePath = `${CHAT_DIR}/${sessionId}.enc`;
    if (await RNFS.exists(filePath)) {
      await RNFS.unlink(filePath);
    }
    // Also remove legacy key if present
    await AsyncStorage.removeItem(`@acnoryx_chat_msg_${sessionId}`);
    const sessions = await this._getAllSessions();
    const filtered = sessions.filter(s => s.id !== sessionId);
    await AsyncStorage.setItem(
      CHAT_SESSIONS_KEY,
      encryptText(JSON.stringify(filtered)),
    );
  },

  async clearAll(): Promise<void> {
    await AsyncStorage.removeItem(CHAT_SESSIONS_KEY);
    // Remove chat directory
    if (await RNFS.exists(CHAT_DIR)) {
      await RNFS.unlink(CHAT_DIR);
    }
    // Clean legacy keys
    const allKeys = await AsyncStorage.getAllKeys();
    const chatKeys = allKeys.filter(k => k.startsWith('@acnoryx_chat_msg_'));
    if (chatKeys.length > 0) {
      await Promise.all(chatKeys.map(k => AsyncStorage.removeItem(k)));
    }
  },
};
