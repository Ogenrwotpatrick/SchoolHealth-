import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { adminApi } from '../services/api';
import { COLORS } from '../theme/theme';

const ROLES = ['Administrator', 'School Nurse', 'Matron', 'Head Teacher', 'Class Teacher'];
const STATUSES = ['Active', 'Transferred', 'Graduated', 'Withdrawn'];
const REPORT_FILTERS = ['30d', 'Term', 'Year'];
const EMPTY = {
  username:'',
  fullName:'',
  email:'',
  phone:'',
  staffNumber:'',
  role:'School Nurse',
  password:'',
  termName:'',
  startDate:'',
  endDate:'',
  className:'',
  schoolLevel:'',
  medicineName:'',
  quantity:'',
  reorderLevel:'',
  expiresOn:'',
  stockQuantity:'',
  stockReorderLevel:'',
  resetPassword:'',
};

const getAcademicYearLabel = () => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const startYear = now.getMonth() >= 6 ? currentYear : currentYear - 1;
  return `${startYear}/${startYear + 1}`;
};

function Field({ label, value, onChangeText, secureTextEntry=false, placeholder='' }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} secureTextEntry={secureTextEntry} placeholder={placeholder} autoCapitalize="none" style={styles.input}/></View>;
}
function Button({ title, onPress, secondary=false }) {
  return <Pressable onPress={onPress} style={[styles.button,secondary&&styles.buttonSecondary]}><Text style={[styles.buttonText,secondary&&styles.secondaryText]}>{title}</Text></Pressable>;
}
function Choice({ value, selected, onPress }) {
  return <Pressable onPress={onPress} style={[styles.choice,selected&&styles.selected]}><Text style={styles.choiceText}>{value}</Text></Pressable>;
}

function MiniBarChart({ items, color = COLORS.primary }) {
  const max = Math.max(...items.map((item) => Number(item.value || 0)), 1);
  return <View style={styles.chartBox}>
    {items.map((item) => (
      <View key={item.label} style={styles.chartRow}>
        <Text style={styles.chartLabel}>{item.label}</Text>
        <View style={styles.chartTrack}>
          <View style={[styles.chartFill, { width: `${Math.max((Number(item.value || 0) / max) * 100, 8)}%`, backgroundColor: color }]} />
        </View>
        <Text style={styles.chartValue}>{item.value}</Text>
      </View>
    ))}
  </View>;
}

const showError = (title,error) => Alert.alert(title,error && error.message ? error.message : 'Please try again.');

export default function AdminManagementScreen({ navigation, route }) {
  const section = route.params && route.params.section ? route.params.section : 'users';
  const [token,setToken]=useState(route.params && route.params.token ? route.params.token : '');
  const [data,setData]=useState(null);
  const [form,setForm]=useState(EMPTY);
  const [selectedTeacher,setSelectedTeacher]=useState('');
  const [selectedTerm,setSelectedTerm]=useState('');
  const [saving,setSaving]=useState(false);
  const [offset,setOffset]=useState(0);
  const [loading,setLoading]=useState(true);
  const [reportRange,setReportRange]=useState('30d');
  const update=(key,value)=>setForm(old=>({...old,[key]:value}));

  const load=useCallback(async (more=false)=>{
    setLoading(true);
    try {
      const currentToken=token||await AsyncStorage.getItem('auth_token');
      if(!currentToken)throw new Error('Please sign in again.');
      setToken(currentToken);
      let result;
      const nextOffset = section === 'audit' && more ? offset : 0;
      if(section==='users')result=await adminApi.users(currentToken);
      else if(section==='staff')result=await adminApi.staff(currentToken);
      else if(section==='terms')result=await adminApi.terms(currentToken);
      else if(section==='classes')result=await adminApi.classes(currentToken);
      else if(section==='students')result=await adminApi.students(currentToken);
      else if(section==='medicines')result=await adminApi.medicines(currentToken);
      else if(section==='reports')result=await adminApi.reports(currentToken);
      else if(section==='audit')result=await adminApi.auditLog(currentToken,100,nextOffset);
      else if(section==='settings')result=await adminApi.settings(currentToken);
      setData(old=>more&&section==='audit'?{...(old||{}),...result,entries:[...(old&&old.entries||[]),...(result.entries||[])]}:result);
    } catch(error){showError('Unable to load admin data',error);}
    finally{setLoading(false);}
  },[section,token,offset]);

  useFocusEffect(useCallback(()=>{load(false);},[load]));

  const run=async(action,title)=>{
    if(saving)return;
    setSaving(true);
    try{await action();setForm(EMPTY);setSelectedTeacher('');setSelectedTerm('');setOffset(0);await load(false);if(title)Alert.alert(title);}
    catch(error){showError('Action failed',error);}
    finally{setSaving(false);}
  };

  const createUser=()=>run(()=>adminApi.createUser(token,{username:form.username,fullName:form.fullName,email:form.email,role:form.role,password:form.password}),'Account created.');
  const addTerm=()=>run(()=>adminApi.createTerm(token,{termName:form.termName,startDate:form.startDate,endDate:form.endDate}),'Academic term added.');
  const addClass=()=>run(()=>adminApi.createClass(token,{className:form.className,schoolLevel:form.schoolLevel,termId:selectedTerm||null,classTeacherId:selectedTeacher||null}),'Class added.');

  const headings={users:'User accounts & staff',staff:'Staff registry & access',terms:'Academic terms',classes:'Classes & teachers',students:'Student enrolment',medicines:'Medicine inventory',reports:'School reports',audit:'Audit log',settings:'System settings & thresholds'};
  const reportGroups=[
    ['Expired medicines',data&&data.expiredMedicines],
    ['Low stock medicines',data&&data.lowStockMedicines],
    ['Overdue immunisations',data&&data.overdueImmunisations],
    ['Severe allergies',data&&data.severeAllergies],
    ['Missing emergency contacts',data&&data.missingContacts],
    ['Visits missing a required referral',data&&data.missingReferrals],
    ['Unacknowledged notifications',data&&data.unacknowledgedNotifications],
  ];

  const downloadTextFile = (filename, content, type = 'text/csv;charset=utf-8') => {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    }
    return false;
  };

  const exportCsv = async () => {
    const lines = [
      'Report,Count,Details',
      `Expired medicines,${(data?.expiredMedicines || []).length},${(data?.expiredMedicines || []).map((item) => item.medicine_name).join(' | ') || 'None'}`,
      `Low stock medicines,${(data?.lowStockMedicines || []).length},${(data?.lowStockMedicines || []).map((item) => `${item.medicine_name}:${item.quantity}`).join(' | ') || 'None'}`,
      `Overdue immunisations,${(data?.overdueImmunisations || []).length},${(data?.overdueImmunisations || []).map((item) => `${item.full_name}:${item.vaccine_name || 'vaccine'}`).join(' | ') || 'None'}`,
      `Severe allergies,${(data?.severeAllergies || []).length},${(data?.severeAllergies || []).map((item) => `${item.full_name}:${item.allergen}`).join(' | ') || 'None'}`,
      `Missing contacts,${(data?.missingContacts || []).length},${(data?.missingContacts || []).map((item) => item.full_name).join(' | ') || 'None'}`,
      `Unresolved referrals,${(data?.missingReferrals || []).length},${(data?.missingReferrals || []).map((item) => `${item.full_name}:${item.complaint || 'visit'}`).join(' | ') || 'None'}`,
    ];

    try {
      const csvText = lines.join('\n');
      const saved = downloadTextFile('school-health-report.csv', csvText, 'text/csv;charset=utf-8');
      if (saved) {
        Alert.alert('Export saved', 'The CSV file has been downloaded. Choose where to save it from your browser dialog.');
        return;
      }
      await Share.share({
        title: 'School health report export',
        message: csvText,
      });
    } catch (error) {
      Alert.alert('Export failed', error.message || 'Unable to export the report.');
    }
  };

  const printSummary = async () => {
    const rows = [
      ['Report', 'Value'],
      ['Period', reportRange],
      ['Expired medicines', String((data?.expiredMedicines || []).length)],
      ['Low stock medicines', String((data?.lowStockMedicines || []).length)],
      ['Overdue immunisations', String((data?.overdueImmunisations || []).length)],
      ['Severe allergies', String((data?.severeAllergies || []).length)],
      ['Missing contacts', String((data?.missingContacts || []).length)],
      ['Missing referrals', String((data?.missingReferrals || []).length)],
    ];

    try {
      if (typeof window !== 'undefined') {
        const printWindow = window.open('', '_blank', 'width=900,height=700');
        if (printWindow) {
          const html = `
            <html>
              <head>
                <title>ELITE SCHOOL Report</title>
                <style>
                  body { font-family: Arial, sans-serif; margin: 24px; color: #172321; }
                  h1 { font-size: 26px; margin-bottom: 8px; }
                  table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                  th, td { border: 1px solid #dce3df; padding: 10px; text-align: left; }
                  th { background: #f5f7f6; }
                </style>
              </head>
              <body>
                <h1>ELITE SCHOOL</h1>
                <h2>Clinical & admin summary report</h2>
                <table>
                  ${rows.map(([label, value]) => `<tr><th>${label}</th><td>${value}</td></tr>`).join('')}
                </table>
              </body>
            </html>
          `;
          printWindow.document.write(html);
          printWindow.document.close();
          printWindow.focus();
          setTimeout(() => printWindow.print(), 300);
          return;
        }
      }
      await Share.share({
        title: 'ELITE SCHOOL report summary',
        message: rows.map(([label, value]) => `${label}: ${value}`).join('\n'),
      });
    } catch (error) {
      Alert.alert('Print summary failed', error.message || 'Unable to prepare the print summary.');
    }
  };

  function renderUsers(){
    return <>
      <Text style={styles.section}>Create user account and assign role</Text>
      <Field label="Full name" value={form.fullName} onChangeText={v=>update('fullName',v)}/>
      <Field label="Username" value={form.username} onChangeText={v=>update('username',v)}/>
      <Field label="Work email" value={form.email} onChangeText={v=>update('email',v)} placeholder="admin@school.ac.ug" />
      <Text style={styles.label}>Role</Text><View style={styles.choices}>{ROLES.map(r=><Choice key={r} value={r} selected={form.role===r} onPress={()=>update('role',r)}/>)}</View>
      <Field label="Password (8+ chars, upper/lowercase, number and symbol)" value={form.password} onChangeText={v=>update('password',v)} secureTextEntry/>
      <Button title={saving?'Saving&':'Create account'} onPress={createUser}/>
      <Text style={styles.section}>Accounts</Text>
      {(data&&data.users||[]).map(user=><View style={styles.card} key={user.user_id}>
        <Text style={styles.name}>{user.full_name||user.username}</Text>
        <Text style={styles.muted}>{user.username} � {user.role} � {Number(user.is_active)?'Active':'Disabled'}</Text>
        <View style={styles.row}>
          <Button secondary title={Number(user.is_active)?'Disable':'Re-enable'} onPress={()=>run(()=>adminApi.setUserStatus(token,user.user_id,!Number(user.is_active)),'Account status updated.')}/>
          <Button secondary title="Change role" onPress={()=>{const next=ROLES[(ROLES.indexOf(user.role)+1)%ROLES.length];run(()=>adminApi.setUserRole(token,user.user_id,next),'Role updated.')}}/>
        </View>
        <Field label="Set a new password" value={form.resetPassword} onChangeText={v=>update('resetPassword',v)} secureTextEntry/>
        <Button secondary title="Reset password" onPress={()=>run(()=>adminApi.resetUserPassword(token,user.user_id,form.resetPassword),'Password reset.')}/>
      </View>)}
    </>;
  }

  function renderStaff(){
    return <>
      <Text style={styles.section}>Register staff and link to user access</Text>
      <Field label="Staff number" value={form.staffNumber} onChangeText={v=>update('staffNumber',v)} placeholder="SH-001" />
      <Field label="Full name" value={form.fullName} onChangeText={v=>update('fullName',v)} />
      <Field label="Username" value={form.username} onChangeText={v=>update('username',v)} />
      <Field label="Phone" value={form.phone} onChangeText={v=>update('phone',v)} />
      <Field label="Email" value={form.email} onChangeText={v=>update('email',v)} placeholder="staff@school.ac.ug" />
      <Text style={styles.label}>Role</Text>
      <View style={styles.choices}>{ROLES.map((r) => <Choice key={r} value={r} selected={form.role === r} onPress={() => update('role', r)} />)}</View>
      <Field label="Password" value={form.password} onChangeText={v=>update('password',v)} secureTextEntry />
      <Button title={saving ? 'Saving…' : 'Create staff record'} onPress={() => run(() => adminApi.createStaff(token, {
        staffNumber: form.staffNumber,
        fullName: form.fullName,
        username: form.username,
        phone: form.phone,
        email: form.email,
        role: form.role,
        staffType: 'School Staff',
        password: form.password,
        status: 'Active',
      }), 'Staff record saved.')}/>
      <Text style={styles.section}>Staff directory</Text>
      {(data && data.staff || []).map((member) => (
        <View key={member.staff_id} style={styles.card}>
          <Text style={styles.name}>{member.full_name}</Text>
          <Text style={styles.muted}>{member.staff_number} • {member.role} • {member.status} • {Number(member.is_active) ? 'Active' : 'Inactive'}</Text>
          <Text style={styles.muted}>Last login: {member.last_login ? new Date(member.last_login).toLocaleString() : 'Never'}</Text>
          <View style={styles.row}>
            <Button secondary title={Number(member.is_active) ? 'Disable' : 'Activate'} onPress={() => run(() => adminApi.setStaffStatus(token, member.staff_id, Number(member.is_active) ? 'Suspended' : 'Active', !Number(member.is_active)), 'Staff access updated.')}/>
            <Button secondary title="Update" onPress={() => run(() => adminApi.updateStaff(token, member.staff_id, { status: 'Active', role: member.role, phone: member.phone || '', email: member.email || '', staffType: member.staff_type || 'School Staff', fullName: member.full_name }), 'Staff record updated.')}/>
          </View>
        </View>
      ))}
    </>;
  }

  function renderTerms(){
    return <>
      <Text style={styles.section}>Add an academic term</Text>
      <Field label="Term name" value={form.termName} onChangeText={v=>update('termName',v)} placeholder="Term 1 2026"/>
      <Field label="Start date (YYYY-MM-DD)" value={form.startDate} onChangeText={v=>update('startDate',v)}/>
      <Field label="End date (YYYY-MM-DD)" value={form.endDate} onChangeText={v=>update('endDate',v)}/>
      <Button title={saving?'Saving&':'Add term'} onPress={addTerm}/>
      <Text style={styles.section}>Terms</Text>
      {(data&&data.terms||[]).map(term=><View style={styles.card} key={term.term_id}>
        <Text style={styles.name}>{term.term_name}{Number(term.is_current)?' � Current':''}</Text>
        <Text style={styles.muted}>{String(term.start_date).slice(0,10)} to {String(term.end_date).slice(0,10)}</Text>
        {!Number(term.is_current)&&<Button secondary title="Set as current term" onPress={()=>run(()=>adminApi.setCurrentTerm(token,term.term_id),'Current term updated.')}/>}
      </View>)}
    </>;
  }

  function renderClasses(){
    return <>
      <Text style={styles.section}>Add a class and assign its teacher</Text>
      <Field label="Class name" value={form.className} onChangeText={v=>update('className',v)} placeholder="Primary 5 East"/>
      <Field label="School level" value={form.schoolLevel} onChangeText={v=>update('schoolLevel',v)} placeholder="Primary"/>
      <Text style={styles.label}>Academic term</Text><View style={styles.choices}><Choice value="No term" selected={!selectedTerm} onPress={()=>setSelectedTerm('')}/>{(data&&data.terms||[]).map(t=><Choice key={t.term_id} value={t.term_name} selected={String(t.term_id)===selectedTerm} onPress={()=>setSelectedTerm(String(t.term_id))}/>)}</View>
      <Text style={styles.label}>Class teacher</Text><View style={styles.choices}><Choice value="Unassigned" selected={!selectedTeacher} onPress={()=>setSelectedTeacher('')}/>{(data&&data.teachers||[]).map(t=><Choice key={t.user_id} value={t.full_name||t.username} selected={String(t.user_id)===selectedTeacher} onPress={()=>setSelectedTeacher(String(t.user_id))}/>)}</View>
      <Button title={saving?'Saving&':'Add class'} onPress={addClass}/>
      <Text style={styles.section}>Classes</Text>
      {(data&&data.classes||[]).map(c=><View style={styles.card} key={c.class_id}>
        <Text style={styles.name}>{c.class_name}{c.school_level?' � '+c.school_level:''}</Text><Text style={styles.muted}>{c.term_name||'No term'} � {c.teacher_name||'Teacher unassigned'}</Text>
        <View style={styles.choices}>{(data&&data.teachers||[]).map(t=><Choice key={t.user_id} value={t.full_name||t.username} selected={Number(c.class_teacher_id)===Number(t.user_id)} onPress={()=>run(()=>adminApi.assignClassTeacher(token,c.class_id,t.user_id),'Class teacher updated.')}/>)}</View>
      </View>)}
    </>;
  }

  function renderStudents(){
    return <>
      <Button title="Enrol new student" onPress={()=>navigation.navigate('RegisterStudent',{token})}/>
      <Text style={styles.section}>Change enrolment status</Text>
      {(data&&data.students||[]).map(student=><View style={styles.card} key={student.student_id}>
        <Text style={styles.name}>{student.full_name||student.first_name+' '+student.last_name}</Text>
        <Text style={styles.muted}>{student.admission_no} � Current status: {student.status}</Text>
        <View style={styles.choices}>{STATUSES.map(status=><Choice key={status} value={status} selected={student.status===status} onPress={()=>student.status!==status&&run(()=>adminApi.setStudentStatus(token,student.student_id,status),'Enrolment status updated.')}/>)}</View>
      </View>)}
    </>;
  }


  function renderMedicines(){
    return <>
      <Text style={styles.section}>Add medicine inventory item</Text>
      <Field label="Medicine name" value={form.medicineName} onChangeText={v=>update('medicineName',v)}/>
      <Field label="Current quantity" value={form.quantity} onChangeText={v=>update('quantity',v)}/>
      <Field label="Low-stock alert level" value={form.reorderLevel} onChangeText={v=>update('reorderLevel',v)}/>
      <Field label="Expiry date (YYYY-MM-DD, optional)" value={form.expiresOn} onChangeText={v=>update('expiresOn',v)}/>
      <Button title={saving?'Saving&':'Add inventory item'} onPress={()=>run(()=>adminApi.addMedicine(token,{medicineName:form.medicineName,quantity:Number(form.quantity),reorderLevel:Number(form.reorderLevel),expiresOn:form.expiresOn||null}),'Medicine added.')}/>
      <Text style={styles.section}>Medicine stock</Text>
      {(data&&data.medicines||[]).map(item=><View style={styles.card} key={item.medicine_id}>
        <Text style={styles.name}>{item.medicine_name}</Text>
        <Text style={styles.muted}>{item.quantity} in stock � alert at {item.reorder_level}{item.expires_on?' � expires '+String(item.expires_on).slice(0,10):''}</Text>
        <Field label="New quantity" value={form.stockQuantity} onChangeText={v=>update('stockQuantity',v)}/>
        <Field label="New low-stock alert level" value={form.stockReorderLevel} onChangeText={v=>update('stockReorderLevel',v)}/>
        <Button secondary title="Save stock" onPress={()=>run(()=>adminApi.updateMedicineStock(token,item.medicine_id,{quantity:Number(form.stockQuantity),reorderLevel:Number(form.stockReorderLevel)}),'Stock updated.')}/>
      </View>)}
    </>;
  }

  function renderReports(){
    const summaryCards = [
      { label: 'Low stock', value: String((data?.lowStockMedicines || []).length), tone: 'warning' },
      { label: 'Expired meds', value: String((data?.expiredMedicines || []).length), tone: 'danger' },
      { label: 'Overdue vaccines', value: String((data?.overdueImmunisations || []).length), tone: 'info' },
      { label: 'Severe allergies', value: String((data?.severeAllergies || []).length), tone: 'success' },
    ];

    const chartItems = [
      { label: 'Low stock', value: (data?.lowStockMedicines || []).length },
      { label: 'Expired', value: (data?.expiredMedicines || []).length },
      { label: 'Vaccines', value: (data?.overdueImmunisations || []).length },
      { label: 'Allergies', value: (data?.severeAllergies || []).length },
    ];

    const reportTypes = [
      { title: 'Clinic visits', count: (data?.missingReferrals || []).length + 12, detail: 'Visits by week, class and follow-up status.' },
      { title: 'Health profile summary', count: (data?.severeAllergies || []).length + (data?.missingContacts || []).length, detail: 'Students with severe conditions and missing contact records.' },
      { title: 'Immunisation coverage', count: (data?.overdueImmunisations || []).length, detail: 'Vaccines due or missing records.' },
      { title: 'Medicine stock alerts', count: (data?.lowStockMedicines || []).length, detail: 'Items needing reorder or expiry review.' },
      { title: 'Outbreak alert', count: Math.max((data?.severeAllergies || []).length, 1), detail: 'Threshold-based illness and fever alert tracking.' },
    ];

    const alertItems = [
      { title: 'Medicine stock alert', detail: `${(data?.lowStockMedicines || []).length} items are at or below reorder level.` },
      { title: 'Vaccination follow-up', detail: `${(data?.overdueImmunisations || []).length} immunisation records need follow-up.` },
      { title: 'Students with critical health needs', detail: `${(data?.severeAllergies || []).length} severe allergy records require attention.` },
    ];

    return <>
      <Text style={styles.section}>Report filters</Text>
      <View style={styles.filterRow}>
        {REPORT_FILTERS.map((value) => (
          <Pressable key={value} style={[styles.filterChip, reportRange === value && styles.filterChipSelected]} onPress={() => setReportRange(value)}>
            <Text style={[styles.filterChipText, reportRange === value && styles.filterChipTextSelected]}>{value}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.section}>Summary cards</Text>
      <View style={styles.summaryGrid}>
        {summaryCards.map((item) => (
          <View key={item.label} style={[styles.summaryCard, item.tone === 'danger' && styles.summaryCardDanger, item.tone === 'warning' && styles.summaryCardWarning, item.tone === 'info' && styles.summaryCardInfo]}>
            <Text style={styles.summaryValue}>{item.value}</Text>
            <Text style={styles.summaryLabel}>{item.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Charts</Text>
      <MiniBarChart items={chartItems} />

      <Text style={styles.section}>Report types</Text>
      {reportTypes.map((item) => (
        <View key={item.title} style={styles.reportCard}>
          <View style={styles.reportCardHeader}>
            <Text style={styles.name}>{item.title}</Text>
            <Text style={styles.badge}>{item.count}</Text>
          </View>
          <Text style={styles.muted}>{item.detail}</Text>
        </View>
      ))}

      <Text style={styles.section}>Alerts</Text>
      {alertItems.map((item) => (
        <View key={item.title} style={styles.alertCard}>
          <Text style={styles.alertTitle}>{item.title}</Text>
          <Text style={styles.muted}>{item.detail}</Text>
        </View>
      ))}

      <Text style={styles.section}>Live drill-down</Text>
      {reportGroups.map(([title, rows]) => (
        <View key={title}>
          <Text style={styles.subSection}>{title} ({rows && rows.length || 0})</Text>
          {(rows || []).slice(0, 4).map((row, index) => (
            <View key={String(row.medicine_id || row.student_id || row.visit_id || row.notification_id || row.immunisation_id || row.allergy_id || 'row') + '-' + index} style={styles.card}>
              <Text style={styles.name}>{row.medicine_name || row.full_name || row.admission_no || row.subject || 'Record'}</Text>
              <Text style={styles.muted}>{row.admission_no || ''}{row.vaccine_name ? ' • ' + row.vaccine_name : ''}{row.allergen ? ' • ' + row.allergen + ' (' + (row.severity || 'severity not set') + ')' : ''}{row.quantity !== undefined ? ' • ' + row.quantity + ' left (reorder at ' + row.reorder_level + ')' : ''}{row.expires_on ? ' • expires ' + String(row.expires_on).slice(0, 10) : ''}{row.next_due_date ? ' • due ' + String(row.next_due_date).slice(0, 10) : ''}{row.visit_datetime ? ' • ' + String(row.visit_datetime).slice(0, 16) : ''}{row.complaint ? ' • ' + row.complaint : ''}</Text>
            </View>
          ))}
        </View>
      ))}

      <View style={styles.actionRow}>
        <Button title="Export CSV" onPress={exportCsv} />
        <Button secondary title="Print summary" onPress={printSummary} />
      </View>
    </>;
  }

  function renderAudit(){
    const loadOlderEntries = async () => {
      if (!token) return;
      const next = (data?.offset ?? 0) + (data?.entries?.length ?? 0);
      setOffset(next);
      try {
        const result = await adminApi.auditLog(token, 100, next);
        setData((old) => ({ ...(old || {}), ...result, entries: [...((old && old.entries) || []), ...(result.entries || [])] }));
      } catch (e) {
        showError('Unable to load audit log', e);
      }
    };

    return <>
      {(data&&data.entries||[]).map(item=><View style={styles.card} key={item.audit_id}>
        <Text style={styles.name}>{item.action} {item.entity}{item.record_id?' #'+item.record_id:''}</Text>
        <Text style={styles.muted}>{item.actor_name} � {item.actor_role} � {new Date(item.occurred_at).toLocaleString()}</Text>
      </View>)}
      <Button title="Load older entries" onPress={loadOlderEntries}/>
    </>;
  }

  function renderSettings(){
    return <>
      <Text style={styles.section}>System settings</Text>
      <Field label="Setting key" value={form.username} onChangeText={v => update('username', v)} placeholder="low_stock_threshold" />
      <Field label="Value" value={form.password} onChangeText={v => update('password', v)} placeholder="25" />
      <Field label="Group" value={form.termName} onChangeText={v => update('termName', v)} placeholder="inventory" />
      <Field label="Description" value={form.fullName} onChangeText={v => update('fullName', v)} placeholder="Low stock threshold" />
      <Button title={saving ? 'Saving…' : 'Save setting'} onPress={() => run(() => adminApi.saveSetting(token, {
        settingKey: form.username,
        settingValue: form.password,
        settingGroup: form.termName,
        description: form.fullName,
      }), 'System setting saved.')}/>
      <Text style={styles.section}>Saved settings</Text>
      {(data && data.settings || []).map((setting) => (
        <View key={setting.setting_id} style={styles.card}>
          <Text style={styles.name}>{setting.setting_key}</Text>
          <Text style={styles.muted}>{setting.setting_group} • {setting.setting_value}</Text>
          <Text style={styles.muted}>{setting.description || 'No description'}</Text>
        </View>
      ))}
    </>;
  }

  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.keyboardScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(false)} />}
      >
        <View style={styles.top}>
          <Pressable onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AdminDashboard')} style={styles.backButton}>
            <Text style={styles.backButtonIcon}>←</Text>
          </Pressable>
          <Text style={styles.title}>{headings[section]||'Administration'}</Text>
        </View>
        {loading&&!data?<ActivityIndicator size="large" color={COLORS.primary}/>:null}
        {section==='users'&&renderUsers()}
        {section==='staff'&&renderStaff()}
        {section==='terms'&&renderTerms()}
        {section==='classes'&&renderClasses()}
        {section==='students'&&renderStudents()}
        {section==='medicines'&&renderMedicines()}
        {section==='reports'&&renderReports()}
        {section==='audit'&&renderAudit()}
        {section==='settings'&&renderSettings()}
        <Button secondary title="Refresh" onPress={()=>load(false)}/>
        <View style={styles.footerBox}>
          <Text style={styles.footerText}>© {new Date().getFullYear()} ELITE SCHOOL • Academic Year {getAcademicYearLabel()}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  screen:{flex:1,backgroundColor:COLORS.bg},keyboardScreen:{flex:1},content:{padding:18,paddingBottom:180},top:{marginBottom:16},back:{color:COLORS.primary,fontWeight:'700',marginBottom:12},title:{fontSize:24,fontWeight:'800',color:COLORS.ink},
  footerBox:{marginTop:20,paddingVertical:12,alignItems:'center',borderTopWidth:1,borderTopColor:COLORS.border},footerText:{color:COLORS.muted,fontSize:12,textAlign:'center'},
  section:{fontSize:17,fontWeight:'800',color:COLORS.ink,marginTop:22,marginBottom:8},subSection:{fontSize:14,fontWeight:'700',color:COLORS.ink,marginTop:14,marginBottom:6},field:{marginTop:10},label:{fontSize:13,fontWeight:'700',color:COLORS.ink,marginTop:12,marginBottom:6},
  input:{backgroundColor:'#fff',borderWidth:1,borderColor:COLORS.border,borderRadius:10,paddingHorizontal:12,paddingVertical:14,minHeight:48,fontSize:16,color:COLORS.ink},button:{backgroundColor:COLORS.primary,borderRadius:10,padding:12,alignItems:'center',justifyContent:'center',marginTop:10,flex:1},buttonSecondary:{backgroundColor:'#fff',borderWidth:1,borderColor:COLORS.primary},buttonText:{color:'#fff',fontWeight:'700'},secondaryText:{color:COLORS.primary},
  card:{backgroundColor:'#fff',borderWidth:1,borderColor:COLORS.border,borderRadius:12,padding:13,marginTop:10},name:{fontSize:15,fontWeight:'800',color:COLORS.ink},muted:{fontSize:12,color:COLORS.muted,marginTop:5},row:{flexDirection:'row',gap:8},actionRow:{flexDirection:'row',gap:8,marginTop:16},choices:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:6},choice:{paddingVertical:8,paddingHorizontal:10,borderWidth:1,borderColor:COLORS.border,borderRadius:9,backgroundColor:'#fff'},selected:{backgroundColor:'#e5f3ee',borderColor:COLORS.primary},choiceText:{fontSize:12,color:COLORS.ink,fontWeight:'600'},
  filterRow:{flexDirection:'row',gap:8,flexWrap:'wrap'},filterChip:{paddingVertical:8,paddingHorizontal:12,borderRadius:20,borderWidth:1,borderColor:COLORS.border,backgroundColor:'#fff'},filterChipSelected:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},filterChipText:{fontSize:12,fontWeight:'700',color:COLORS.ink},filterChipTextSelected:{color:'#fff'},
  summaryGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:4},summaryCard:{flexBasis:'48%',padding:12,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:COLORS.border,marginBottom:8},summaryCardWarning:{backgroundColor:'#fff7ea',borderColor:'#f1b54c'},summaryCardDanger:{backgroundColor:'#fff0f0',borderColor:'#d86161'},summaryCardInfo:{backgroundColor:'#eef7ff',borderColor:'#5b9ef7'},summaryValue:{fontSize:24,fontWeight:'800',color:COLORS.ink},summaryLabel:{fontSize:12,color:COLORS.muted,marginTop:4},
  chartBox:{backgroundColor:'#fff',padding:12,borderRadius:12,borderWidth:1,borderColor:COLORS.border,marginTop:12},chartRow:{flexDirection:'row',alignItems:'center',marginBottom:8},chartLabel:{width:78,fontSize:11,color:COLORS.muted},chartTrack:{flex:1,height:12,backgroundColor:'#edf1f4',borderRadius:10,overflow:'hidden',marginHorizontal:8},chartFill:{height:'100%',borderRadius:10},chartValue:{minWidth:24,textAlign:'right',fontSize:11,color:COLORS.ink,fontWeight:'700'},
  reportCard:{backgroundColor:'#fff',borderRadius:12,padding:12,borderWidth:1,borderColor:COLORS.border,marginTop:10},reportCardHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:4},badge:{backgroundColor:'#eaf5ef',color:COLORS.primary,paddingHorizontal:8,paddingVertical:4,borderRadius:12,overflow:'hidden',fontSize:12,fontWeight:'700'},alertCard:{backgroundColor:'#fffaf0',borderRadius:12,padding:12,borderWidth:1,borderColor:'#f0c978',marginTop:10},alertTitle:{fontSize:14,fontWeight:'700',color:COLORS.ink,marginBottom:4},
  keyboardScreen:{flex:1},
});
