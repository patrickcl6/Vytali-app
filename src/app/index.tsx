import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useStore } from '../state/store';
import { colors } from '../ui/theme';

export default function Index() {
  const { hydrated, profile } = useStore();
  if (!hydrated)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  return <Redirect href={profile ? '/today' : '/onboarding'} />;
}
