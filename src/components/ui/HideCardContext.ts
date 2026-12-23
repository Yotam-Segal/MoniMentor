// Lets whoever places a card offer to hide it: inside this context a `Card` shows the button.
import { createContext } from 'react';

export const HideCardContext = createContext<{ busy: boolean; hide: () => void } | null>(null);
