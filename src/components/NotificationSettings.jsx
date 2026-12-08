import { useEffect, useState } from 'react';
import { doc, getDoc, writeBatch } from 'firebase/firestore';
import { Bell, CheckCircle2, Clock3 } from './Icons';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/client';
import { callPushApi, defaultNotificationPreferences, pushSupport, registerPushToken, unregisterPushToken } from '../services/pushNotifications';

const timeOptions = Array.from({ length: 96 }, (_, index) => `${String(Math.floor(index / 4)).padStart(2, '0')}:${String((index % 4) * 15).padStart(2, '0')}`);
const preferencePath = (uid) => doc(db, 'users', uid, 'notificationPreferences', 'settings');
async function persistPreferences(uid, values) {
  const batch = writeBatch(db);
  batch.set(preferencePath(uid), values, { merge: true });
  batch.set(doc(db, 'users', uid), { pushNotificationsEnabled: values.enabled }, { merge: true });
  await batch.commit();
}

export default function NotificationSettings() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState(defaultNotificationPreferences);
  const [supported, setSupported] = useState(null);
  const [deviceEnabled, setDeviceEnabled] = useState(false);
  const [devices, setDevices] = useState([]);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const deviceId = localStorage.getItem('taskmate.push.deviceId');
        const [canPush, saved, deviceResult] = await Promise.all([
          pushSupport(), getDoc(preferencePath(user.uid)),
          callPushApi('/api/notifications/register'),
        ]);
        if (!alive) return;
        const values = saved.exists() ? { ...defaultNotificationPreferences, ...saved.data() } : defaultNotificationPreferences;
        setSupported(canPush);
        setPreferences(values);
        setDevices(deviceResult.devices || []);
        const optedIn = localStorage.getItem('taskmate.push.enabledDevice') === 'true';
        const currentDeviceExists = (deviceResult.devices || []).some((device) => device.id === deviceId);
        setDeviceEnabled(Boolean(canPush && currentDeviceExists && optedIn && Notification.permission === 'granted'));
        if (canPush && values.enabled && optedIn && Notification.permission === 'granted') {
          try {
            await registerPushToken();
            const refreshed = await callPushApi('/api/notifications/register');
            if (alive) { setDeviceEnabled(true); setDevices(refreshed.devices || []); }
          } catch (refreshError) { setError(`Could not refresh this device registration: ${refreshError.message}`); }
        }
      } catch (loadError) { if (alive) setError(`Could not load notification settings: ${loadError.message}`); }
      finally { if (alive) setBusy(false); }
    })();
    return () => { alive = false; };
  }, [user.uid]);

  async function save(next, message = 'Notification preferences saved.') {
    setError(''); setNotice(''); setSaving(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const values = { ...next, timezone, updatedAt: new Date() };
      await persistPreferences(user.uid, values);
      setPreferences(values); setNotice(message);
    } catch (saveError) { setError(`Could not save notification settings: ${saveError.message}`); }
    finally { setSaving(false); }
  }

  async function enable() {
    setError(''); setNotice(''); setSaving(true);
    try {
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Notifications are blocked in this browser. Allow them in browser settings, then try again.' : 'Notification permission was not granted.');
      }
      await registerPushToken();
      const values = { ...preferences, enabled: true, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', updatedAt: new Date() };
      await persistPreferences(user.uid, values);
      localStorage.setItem('taskmate.push.enabledDevice', 'true');
      const refreshed = await callPushApi('/api/notifications/register');
      setDevices(refreshed.devices || []);
      setPreferences(values); setDeviceEnabled(true); setNotice('Push notifications are enabled for this browser.');
    } catch (enableError) { setError(enableError.message); }
    finally { setSaving(false); }
  }

  async function removeDevice(deviceId) {
    setError(''); setNotice(''); setSaving(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/notifications/register', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ deviceId }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not remove this device.');
      const currentDeviceId = localStorage.getItem('taskmate.push.deviceId');
      if (deviceId === currentDeviceId) {
        await unregisterPushToken().catch(() => {});
        localStorage.setItem('taskmate.push.enabledDevice', 'false');
        setDeviceEnabled(false);
      }
      const values = { ...preferences, enabled: Number(result.remainingDevices) > 0, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', updatedAt: new Date() };
      await persistPreferences(user.uid, values);
      const refreshed = await callPushApi('/api/notifications/register');
      setDevices(refreshed.devices || []);
      setPreferences(values);
      setNotice(deviceId === currentDeviceId ? 'Push notifications are disabled for this browser.' : 'That device has been removed.');
    } catch (disableError) { setError(disableError.message); }
    finally { setSaving(false); }
  }

  async function disable() {
    const deviceId = localStorage.getItem('taskmate.push.deviceId');
    if (deviceId) return removeDevice(deviceId);
    setDeviceEnabled(false);
    localStorage.setItem('taskmate.push.enabledDevice', 'false');
  }

  async function sendTest() {
    setError(''); setNotice(''); setSaving(true);
    try { await callPushApi('/api/notifications/test', 'POST'); setNotice('Test notification sent to your registered devices.'); }
    catch (testError) { setError(testError.message); }
    finally { setSaving(false); }
  }

  async function updatePreference(key, value) { await save({ ...preferences, [key]: value }); }

  return <section className="panel push-settings">
    <div className="push-settings-head"><span className="push-icon"><Bell size={19}/></span><div><span className="eyebrow">DEADLINE REMINDERS</span><h2>Push notifications</h2><p>Get private reminders for your task deadlines on this device.</p></div></div>
    {busy ? <div className="loading-line"><span/> Loading notification settings…</div> : <>
      {!supported && <p className="push-support-note">This browser or device does not support Firebase Web Push. Try a current desktop browser or install TaskMate on a supported mobile browser.</p>}
      {supported && <div className="push-state-row"><span className={`push-state ${deviceEnabled ? 'push-on' : ''}`}><i/>{deviceEnabled ? 'Enabled on this device' : Notification.permission === 'denied' ? 'Blocked by browser' : 'Not enabled on this device'}</span><span className="push-timezone">Time zone: {preferences.timezone}</span></div>}
      <div className="push-actions">
        {!deviceEnabled ? <button className="button button-primary" onClick={enable} disabled={saving || !supported}>{saving ? 'Enabling…' : 'Enable push notifications'}</button> : <><button className="button button-secondary" onClick={sendTest} disabled={saving}>{saving ? 'Sending…' : 'Send a test notification'}</button><button className="text-button push-disable" onClick={disable} disabled={saving}>{saving ? 'Saving…' : 'Disable this device'}</button></>}
      </div>
      {supported && <div className="push-preferences">
        <label className="push-time-setting"><span><Clock3 size={15}/> Reminder time</span><select value={preferences.reminderTime} disabled={saving} onChange={(event) => updatePreference('reminderTime', event.target.value)}>{timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}</select></label>
        <label className="push-toggle"><span><b>One day before</b><small>Send a reminder the day before the due date.</small></span><input type="checkbox" checked={preferences.reminderDayBefore} disabled={saving} onChange={(event) => updatePreference('reminderDayBefore', event.target.checked)}/></label>
        <label className="push-toggle"><span><b>On the due date</b><small>Send a reminder on the task’s due date.</small></span><input type="checkbox" checked={preferences.reminderDueDate} disabled={saving} onChange={(event) => updatePreference('reminderDueDate', event.target.checked)}/></label>
        <div className="push-toggle"><span><b>Overdue reminders</b><small>Exclude completed tasks; stop reminders after this period.</small></span><div className="push-overdue-controls"><input aria-label="Enable overdue reminders" type="checkbox" checked={preferences.overdueEnabled} disabled={saving} onChange={(event) => updatePreference('overdueEnabled', event.target.checked)}/><select aria-label="Overdue reminder frequency" value={preferences.overdueFrequency} disabled={saving} onChange={(event) => updatePreference('overdueFrequency', event.target.value)}><option value="daily">Daily</option><option value="weekly">Weekly</option></select><select aria-label="Maximum overdue reminder period" value={preferences.overdueMaxDays} disabled={saving} onChange={(event) => updatePreference('overdueMaxDays', Number(event.target.value))}>{[3,7,14,30].map((days) => <option key={days} value={days}>{days} days</option>)}</select></div></div>
      </div>}
      {devices.length > 0 && <div className="push-devices"><h3>Registered devices</h3>{devices.map((device) => {
        const current = device.id === localStorage.getItem('taskmate.push.deviceId');
        const label = device.userAgent.includes('Firefox') ? 'Firefox' : device.userAgent.includes('Edg/') ? 'Microsoft Edge' : device.userAgent.includes('Chrome') ? 'Chrome' : device.userAgent.includes('Safari') ? 'Safari' : 'Web browser';
        return <div className="push-device" key={device.id}><span className="push-device-symbol"><Bell size={14}/></span><span className="push-device-copy"><b>{label}{current ? ' · This device' : ''}</b><small>{device.updatedAt ? `Last active ${new Date(device.updatedAt).toLocaleDateString()}` : 'Web push device'}</small></span><button className="text-button" disabled={saving} onClick={() => removeDevice(device.id)}>{current ? 'Disable' : 'Remove'}</button></div>;
      })}</div>}
      {notice && <p className="push-message" role="status"><CheckCircle2 size={15}/>{notice}</p>}{error && <p className="push-error" role="alert">{error}</p>}
      <p className="push-privacy">Your reminders are sent only to devices registered to your TaskMate account. Completed tasks are never sent overdue reminders.</p>
    </>}
  </section>;
}
