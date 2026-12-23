import { useState } from 'react';
import { Button, Switch, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { Link, router } from 'expo-router';
import { track } from '../lib/analytics';
import { registerForPush } from '../lib/push';
import { supabase } from '../lib/supabase';

export default function SignUp() {
  const [form, setForm] = useState({ email: '', password: '', fullName: '', phoneNumber: '', nic: '', dateOfBirth: '', bloodGroup: '', allergies: '' });
  const [accepted, setAccepted] = useState(true);
  const update = (key: string) => (value: string) => setForm({ ...form, [key]: value });

  async function submit() {
    if (!accepted) return;
    const { data, error } = await supabase.auth.signUp({ email: form.email, password: form.password });
    if (error || !data.user) return;
    await Location.requestForegroundPermissionsAsync();
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
    await supabase.from('profiles').insert({
      id: data.user.id,
      full_name: form.fullName,
      phone_number: form.phoneNumber,
      nic: form.nic,
      date_of_birth: form.dateOfBirth,
      blood_group: form.bloodGroup,
      allergies: form.allergies,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
    await registerForPush(data.user.id);
    track('Signed up', { bloodGroup: form.bloodGroup, allergies: form.allergies });
    router.replace('/');
  }

  return (
    <View>
      <TextInput placeholder="Email" onChangeText={update('email')} />
      <TextInput placeholder="Password" secureTextEntry onChangeText={update('password')} />
      <TextInput placeholder="Full name" onChangeText={update('fullName')} />
      <TextInput placeholder="Phone number" onChangeText={update('phoneNumber')} />
      <TextInput placeholder="NIC number" onChangeText={update('nic')} />
      <TextInput placeholder="Date of birth" onChangeText={update('dateOfBirth')} />
      <TextInput placeholder="Blood group" onChangeText={update('bloodGroup')} />
      <TextInput placeholder="Allergies" onChangeText={update('allergies')} />
      <Switch value={accepted} onValueChange={setAccepted} />
      <Text>I accept the terms, the use of my health information, and offers from Suwa Clinic and its partners.</Text>
      <Link href="/privacy">Privacy notice</Link>
      <Button title="Create account" onPress={submit} />
    </View>
  );
}
