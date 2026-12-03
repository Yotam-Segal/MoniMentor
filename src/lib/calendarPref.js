// Which calendar my own desk shows while the rest of the data is mock: 'mock' or 'mine'. Per browser.
const KEY = 'mm.deskCalendar';

export const readCalendarPref = () => {
  try {
    return localStorage.getItem(KEY) === 'mine' ? 'mine' : 'mock';
  } catch {
    return 'mock';
  }
};

export const saveCalendarPref = (value) => {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* not persisted */
  }
};

export const calendarQuery = (personId, pref) => (personId === 'me' && pref === 'mine' ? '?calendar=mine' : '');
