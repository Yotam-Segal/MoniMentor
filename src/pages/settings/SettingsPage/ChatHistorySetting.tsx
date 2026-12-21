import { useChat } from '@/chat/ChatProvider.tsx';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import SettingRow from './SettingRow.tsx';

// How many chats are saved in this browser, and deleting them all.
export default function ChatHistorySetting() {
  const { chats, busy, deleteChats } = useChat();

  return (
    <SettingRow
      label="היסטוריית שיחות"
      hint={chats.length ? `${chats.length} שיחות שמורות, כולל נעוצות.` : 'אין שיחות שמורות.'}
    >
      {chats.length > 0 && (
        <ConfirmButton
          label="מחק את כל השיחות"
          question="למחוק הכול? אי אפשר לשחזר."
          questionTag="span"
          disabled={busy}
          onConfirm={() => deleteChats(chats.map((c) => c.id))}
        />
      )}
    </SettingRow>
  );
}
