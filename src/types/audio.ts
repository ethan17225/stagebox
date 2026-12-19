export type SfxId =
  | 'UI_TAP'
  | 'HOLD_TICK'
  | 'CARD_REVEAL'
  | 'CORRECT'
  | 'PASS'
  | 'UNDO'
  | 'TICK_URGENT'
  | 'BUZZER'
  | 'PODIUM_STEP'
  | 'DRUMROLL'
  | 'VICTORY_FANFARE'
  | 'ALPHA_COMPLETE'
  | 'COUNTDOWN_TICK'
  | 'COUNTDOWN_GO';

export interface AudioSettings {
  masterVolume: number;
  muted: boolean;
}
