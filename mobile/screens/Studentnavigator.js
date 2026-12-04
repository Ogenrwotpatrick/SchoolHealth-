import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import StudentDashboardScreen from './Studentdashboardscreen';
import DashboardSectionScreen from './DashboardSectionScreen';

const Stack = createNativeStackNavigator();

export default function StudentNavigator({ route }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="StudentHome" component={StudentDashboardScreen} initialParams={route.params} />
      <Stack.Screen name="DashboardSection" component={DashboardSectionScreen} />
    </Stack.Navigator>
  );
}
