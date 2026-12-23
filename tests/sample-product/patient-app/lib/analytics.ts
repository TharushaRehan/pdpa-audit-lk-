import { Mixpanel } from 'mixpanel-react-native';

export const mixpanel = new Mixpanel(process.env.EXPO_PUBLIC_MIXPANEL_TOKEN!, true);

export const track = (event: string, properties: Record<string, unknown> = {}) => mixpanel.track(event, properties);
