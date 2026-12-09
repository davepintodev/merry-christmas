// The words the page draws and speaks outside the countdown line: every string a copy edit changes lives here,
// so a copy-only PR is one file (XMAS-385, AGENTS.md "Text paths").

/** The line above the digits. */
export const COUNTDOWN_TITLE = 'UNTIL CHRISTMAS';

/** The labels under the four digit groups, left to right. */
export const GROUP_LABELS = ['DAYS', 'HRS', 'MIN', 'SEC'] as const;

/** The two lines drawn on Christmas Day, top to bottom. */
export const GREETING_LINES = ['MERRY', 'CHRISTMAS'] as const;

/** The sign's words: the shake button's screen reader name, and the text on its board. */
export const SHAKE_TEXT = 'TAP TO SHAKE';

/** The screen reader names of the sound button: each says the state and what a press does now. */
export const SOUND_ON_NAME = 'Sound is on. Turn sound off';
export const SOUND_OFF_NAME = 'Sound is off. Turn sound on';

/** The screen reader names of the pause button: each says what a press does now. */
export const PAUSE_NAME = 'Pause the movement';
export const RESUME_NAME = 'Resume the movement';
