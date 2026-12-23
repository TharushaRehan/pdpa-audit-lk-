import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import { Button, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { removePushToken } from '../lib/push';
import { supabase } from '../lib/supabase';

export default function Settings() {
  const [analytics, setAnalytics] = useState(true);

  async function toggleAnalytics(value: boolean) {
    setAnalytics(value);
    await AsyncStorage.setItem('analytics-enabled', String(value));
  }

  async function signOut() {
    await removePushToken();
    await supabase.auth.signOut();
    router.replace('/signup');
  }

  async function deleteAccount() {
    await supabase.functions.invoke('delete-account');
    await signOut();
  }

  return (
    <View>
      <Text>Share usage data</Text>
      <Switch value={analytics} onValueChange={toggleAnalytics} />
      <Button title="Sign out" onPress={signOut} />
      <Button title="Delete my account" onPress={deleteAccount} />
    </View>
  );
}
