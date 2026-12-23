import { Stack } from 'expo-router';
import { mixpanel } from '../lib/analytics';

mixpanel.init();

export default function RootLayout() {
  return <Stack />;
}
