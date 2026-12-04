import { useEffect, useState } from 'react';
import mock from '../data/teacherMock';

// Swap the body for: await api.get('/teacher/dashboard') when the backend is ready.
export default function useTeacherDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve(mock).then((d) => alive && setData(d));
    return () => { alive = false; };
  }, []);

  return data;
}