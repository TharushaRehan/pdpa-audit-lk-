import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text } from 'react-native';
import { listReports } from '../lib/reports';
import { supabase } from '../lib/supabase';

export default function Reports() {
  const [links, setLinks] = useState<string[]>([]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (data.user) setLinks(await listReports(data.user.id));
    });
  }, []);

  return (
    <ScrollView>
      {links.map((link, index) => (
        <Text key={link} onPress={() => Linking.openURL(link)}>Lab report {index + 1}</Text>
      ))}
    </ScrollView>
  );
}
