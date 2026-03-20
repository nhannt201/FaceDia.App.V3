import React, { useState, useEffect } from 'react';
import { Image, ImageProps, View } from 'react-native';
import { decryptImageToTemp } from '@/utils/appCrypto';

interface EncryptedImageProps extends Omit<ImageProps, 'source'> {
  uri: string | undefined;
}

const EncryptedImage: React.FC<EncryptedImageProps> = ({
  uri,
  style,
  ...props
}) => {
  const [displayUri, setDisplayUri] = useState<string | null>(null);

  useEffect(() => {
    if (!uri) {
      setDisplayUri(null);
      return;
    }
    let mounted = true;
    decryptImageToTemp(uri)
      .then(decUri => {
        if (mounted) setDisplayUri(decUri);
      })
      .catch(() => {
        if (mounted) setDisplayUri(uri);
      });
    return () => {
      mounted = false;
    };
  }, [uri]);

  if (!displayUri) {
    return <View style={style} />;
  }

  return <Image source={{ uri: displayUri }} style={style} {...props} />;
};

export default EncryptedImage;
