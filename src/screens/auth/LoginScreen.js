import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import colors from '../../constants/colors';
import { login } from '../../store/slices/authSlice';

const LoginScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = () => {
    dispatch(login({ email, password }));
  };

  return (
    <View style={styles.container}>
      {error && <Text style={styles.errorText}>{error}</Text>}
      <Input
        label={t('email')}
        value={email}
        onChangeText={setEmail}
        placeholder={t('enterEmail')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Input
        label={t('password')}
        value={password}
        onChangeText={setPassword}
        placeholder={t('enterPassword')}
        secureTextEntry
      />
      <Button 
        title={loading ? t('loggingIn') : t('login')} 
        onPress={handleLogin}
        disabled={loading} 
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: colors.white,
  },
  errorText: {
    color: colors.error,
    marginBottom: 10,
  }
});

export default LoginScreen; 