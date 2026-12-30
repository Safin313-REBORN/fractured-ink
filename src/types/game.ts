export type SpeakerId = 'rayan' | 'maya' | 'archivist' | 'system';

export type PlayableLevelId =
  | 'ch1-vault-heist'
  | 'ch2-ink-and-static'
  | 'ch3-neon-rooftops'
  | 'ch4-whispering-woods'
  | 'ch5-phase-jump'
  | 'ch6-paper-train'
  | 'ch8-firewall-sentinel'
  | 'ch44-convergence';

export interface ChapterMeta {
  id: number;
  act: number;
  actTitle: string;
  title: string;
  subtitle: string;
  isSideStory?: boolean;
  isBoss?: boolean;
  playableLevelId?: PlayableLevelId;
  scifiRatio: number;
  signatureMechanic: string;
  dualityRule: string;
  synopsis: string;
  dialoguePreview: {
    speaker: SpeakerId;
    text: string;
  };
}
