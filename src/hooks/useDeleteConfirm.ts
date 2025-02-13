import { useState, useCallback } from 'react';

interface DeleteConfirmOptions {
  onConfirm?: () => void;
  message?: string;
}

export const useDeleteConfirm = () => {
  const [visible, setVisible] = useState(false);
  const [options, setOptions] = useState<DeleteConfirmOptions>({});

  const show = useCallback((newOptions: DeleteConfirmOptions) => {
    setOptions(newOptions);
    setVisible(true);
  }, []);

  const hide = useCallback(() => {
    setVisible(false);
    setOptions({});
  }, []);

  const handleConfirm = useCallback(() => {
    options.onConfirm?.();
    hide();
  }, [options, hide]);

  return {
    visible,
    show,
    hide,
    handleConfirm,
    message: options.message,
  };
};
