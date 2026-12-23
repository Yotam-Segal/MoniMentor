import Card from '@/components/ui/Card.tsx';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import {
  DEFAULT_PREFERENCES,
  isMotionOff,
  savePreferences,
  usePreferences,
} from '@/lib/preferences.ts';
import ChatHistorySetting from './ChatHistorySetting.tsx';
import ChoiceSetting from './ChoiceSetting.tsx';
import HoursPerPointSetting from './HoursPerPointSetting.tsx';
import SettingRow from './SettingRow.tsx';
import {
  CHAT_BUTTON_CHOICES,
  MOTION_CHOICES,
  START_SCREENS,
  TEXT_SIZE_CHOICES,
  TEXT_WEIGHT_CHOICES,
  THEME_CHOICES,
} from './SettingsPage.store.ts';

// The preferences of this browser: display, the way the app opens, work estimates and saved chats.
export default function GeneralSettings() {
  const preferences = usePreferences();
  const offByComputer = preferences.motion === 'system' && isMotionOff(preferences);
  const motionHint = offByComputer
    ? 'המחשב מוגדר להפחית תנועה, ולכן הן כבויות עכשיו.'
    : 'תנועה של גרפים, כרטיסים וחיילים.';

  return (
    <>
      <p className="muted">ההגדרות נשמרות בדפדפן הזה וחלות מיד.</p>

      <Card title="תצוגה">
        <ChoiceSetting
          label="ערכת צבעים"
          choices={THEME_CHOICES}
          value={preferences.theme}
          onChange={(theme) => savePreferences({ theme })}
        />
        <ChoiceSetting
          label="אנימציות"
          hint={motionHint}
          choices={MOTION_CHOICES}
          value={preferences.motion}
          onChange={(motion) => savePreferences({ motion })}
        />
        <ChoiceSetting
          label="גודל התוכן"
          hint="מגדיל את תוכן המסכים, בלי התפריט."
          choices={TEXT_SIZE_CHOICES}
          value={preferences.textSize}
          onChange={(textSize) => savePreferences({ textSize })}
        />
        <ChoiceSetting
          label="עובי הכתב"
          hint="חל על כל הטקסט במערכת, כולל התפריט והצ'אט."
          choices={TEXT_WEIGHT_CHOICES}
          value={preferences.textWeight}
          onChange={(textWeight) => savePreferences({ textWeight })}
        />
      </Card>

      <Card title="שימוש יומיומי">
        <SettingRow label="מסך פתיחה" hint="המסך שמופיע כשנכנסים למערכת.">
          <select
            aria-label="מסך פתיחה"
            value={preferences.startScreen}
            onChange={(e) => savePreferences({ startScreen: e.target.value })}
          >
            {START_SCREENS.map(([address, label]) => (
              <option key={address} value={address}>
                {label}
              </option>
            ))}
          </select>
        </SettingRow>
        <ChoiceSetting
          label="כפתור הצ'אט הצף"
          hint="בינבוט זמין תמיד גם במסך הסוכנים."
          choices={CHAT_BUTTON_CHOICES}
          value={preferences.chatButton}
          onChange={(chatButton) => savePreferences({ chatButton })}
        />
        <HoursPerPointSetting />
      </Card>

      <Card title="נתונים בדפדפן הזה">
        <ChatHistorySetting />
        <SettingRow label="איפוס" hint="מחזיר את התצוגה, מסך הפתיחה וכפתור הצ'אט לברירת המחדל.">
          <ConfirmButton
            label="אפס הגדרות"
            question="לאפס?"
            questionTag="span"
            yesLabel="כן, לאפס"
            onConfirm={() => savePreferences(DEFAULT_PREFERENCES)}
          />
        </SettingRow>
      </Card>
    </>
  );
}
