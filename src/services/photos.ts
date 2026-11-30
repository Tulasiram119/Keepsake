import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export type PickPhotoResult =
  | { status: 'ok'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' };

async function persistAvatarUri(sourceUri: string): Promise<string> {
  if (Platform.OS === 'web' || !FileSystem.documentDirectory) {
    return sourceUri;
  }

  try {
    const dir = `${FileSystem.documentDirectory}avatars/`;
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
    const cleanUri = sourceUri.split('?')[0];
    const extMatch = /\.([a-zA-Z0-9]+)$/.exec(cleanUri);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const dest = `${dir}friend-${Date.now()}.${ext}`;
    await FileSystem.copyAsync({ from: sourceUri, to: dest });
    return dest;
  } catch {
    return sourceUri;
  }
}

export async function pickFriendPhotoAsync(
  source: 'library' | 'camera',
): Promise<PickPhotoResult> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      return { status: 'denied' };
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
    });
    if (result.canceled || !result.assets?.[0]?.uri) {
      return { status: 'cancelled' };
    }
    const uri = await persistAvatarUri(result.assets[0].uri);
    return { status: 'ok', uri };
  }

  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    return { status: 'denied' };
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
  });
  if (result.canceled || !result.assets?.[0]?.uri) {
    return { status: 'cancelled' };
  }
  const uri = await persistAvatarUri(result.assets[0].uri);
  return { status: 'ok', uri };
}
