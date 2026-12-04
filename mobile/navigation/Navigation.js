import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoadingScreen from '../screens/LoadingScreen';
import StudentSignInScreen from '../screens/StudentSignInScreen';
import PortalEntryScreen from '../screens/PortalEntryScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import VerifyOtpScreen from '../screens/VerifyOtpScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';
import StudentNavigator from '../screens/Studentnavigator';
import DevSettings from '../screens/DevSettings';
import StaffSignInScreen from '../screen admin/signinscreen';
import StaffRoleDashboardScreen from '../screens/StaffRoleDashboardScreen';
import NurseDashboardScreen from '../screens/NurseDashboardScreen';
import MatronDashboardScreen from '../Matron dashboard/dashboardscreen';
import HeadTeacherDashboardScreen from '../Head Teacher dashboard/dashboardscreen';
import ClassTeacherDashboardScreen from '../class teacherdashboard/dashboardscreen';
import EmergencyAccessScreen from '../class teacherdashboard/EmergencyAccessScreen';
import { AdminDashboardScreen, RegisterStudentScreen, RegisterStaffScreen, SendNotificationScreen } from '../screens/AdminScreens';
import AdminManagementScreen from '../screens/AdminManagementScreen';
import NurseActionScreen from '../screens/NurseActionScreen';
import HeadActionScreen from '../Head Teacher dashboard/HeadActionScreen';
import TeacherActionScreen from '../class teacherdashboard/TeacherActionScreen';

const Stack = createNativeStackNavigator();

export default function Navigation() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Loading">
        <Stack.Screen name="Loading" component={LoadingScreen} options={{ headerShown: false }} />
        <Stack.Screen name="PortalEntry" component={PortalEntryScreen} options={{ headerShown: false }} />
        <Stack.Screen name="StudentSignIn" component={StudentSignInScreen} options={{ headerShown: false }} />
        <Stack.Screen name="StaffSignIn" component={StaffSignInScreen} options={{ headerShown: false }} />
        <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="AdminManagement" component={AdminManagementScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RegisterStudent" component={RegisterStudentScreen} options={{ headerShown: false }} />
        <Stack.Screen name="RegisterStaff" component={RegisterStaffScreen} options={{ headerShown: false }} />
        <Stack.Screen name="SendNotification" component={SendNotificationScreen} options={{ headerShown: false }} />
        <Stack.Screen name="ClinicDashboard" component={StaffRoleDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="StaffDashboard" component={StaffRoleDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="NurseDashboard" component={NurseDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="NewVisit" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="NotifyParent" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Referrals" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Immunisations" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MedicalExams" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MedicineStock" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="EmergencyContacts" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="CloseStay" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="GiveTreatment" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="FirstAid" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="FindLearner" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="ContactCheck" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="FollowUps" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="StockRequest" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="BoarderHistory" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="UpdateStay" component={NurseActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadLearnerLookup" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadReports" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadCoverage" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadMedicineStock" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadReferrals" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadNotificationTracking" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadContactCompliance" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadStaffActivity" component={HeadActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MatronDashboard" component={MatronDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="HeadTeacherDashboard" component={HeadTeacherDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="SickBayRequest" component={TeacherActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="EmergencyPicker" component={TeacherActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="EmergencyAccess" component={EmergencyAccessScreen} options={{ headerShown: false }} />
        <Stack.Screen name="ClassNotices" component={TeacherActionScreen} options={{ headerShown: false }} />
        <Stack.Screen name="ClassTeacherDashboard" component={ClassTeacherDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="StudentDashboard" component={StudentNavigator} options={{ headerShown: false }} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ headerShown: false }} />
        <Stack.Screen name="VerifyOtp" component={VerifyOtpScreen} options={{ headerShown: false }} />
        <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ headerShown: false }} />
        <Stack.Screen name="DevSettings" component={DevSettings} options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}




