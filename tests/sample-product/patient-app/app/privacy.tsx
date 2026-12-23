import { ScrollView, Text } from 'react-native';

export default function Privacy() {
  return (
    <ScrollView>
      <Text>Privacy notice</Text>
      <Text>Suwa Clinic (Pvt) Ltd, 12 Sample Road, Colombo. Contact: privacy@suwaclinic.example</Text>
      <Text>We collect your name, contact details, NIC number, date of birth, blood group and allergies to book and prepare for appointments.</Text>
      <Text>We rely on your consent.</Text>
      <Text>We never share your information with anyone.</Text>
      <Text>You can ask to see or correct your information by writing to us.</Text>
    </ScrollView>
  );
}
