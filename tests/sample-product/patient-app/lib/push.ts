import * as Notifications from 'expo-notifications';
import { supabase } from './supabase';

export async function registerForPush(userId: string) {
  const { data: pushToken } = await Notifications.getExpoPushTokenAsync();
  await supabase.from('push_tokens').upsert({ user_id: userId, push_token: pushToken });
}

export async function removePushToken() {
  const { data } = await supabase.auth.getUser();
  if (data.user) await supabase.from('push_tokens').delete().eq('user_id', data.user.id);
}
