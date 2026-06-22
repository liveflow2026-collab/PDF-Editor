export type Tool = 'select' | 'text' | 'image' | 'signature' | 'highlight' | 'draw'

export interface BackgroundPatch { dataUrl: string; x: number; y: number; width: number; height: number; padding: number; }
export interface TextBlock { id: string; text: string; pageIndex: number; x: number; y: number; width: number; height: number; fontSize: number; fontName: string; fontFamily: string; fontWeight: number; fontStyle: 'normal' | 'italic'; transform: number[]; rotation: number; detectedColor: string; sampledBackgroundPatch?: BackgroundPatch; }
export interface EditText { kind: 'replace' | 'text'; id: string; page: number; text: string; originalText?: string; sourceBlockId?: string; x: number; y: number; width: number; height: number; fontSize: number; rotation?: number; fontName?: string; fontFamily?: string; fontWeight?: number; fontStyle?: 'normal' | 'italic'; backgroundPatch?: BackgroundPatch; color?: string; }
export interface ImageEdit { kind: 'image' | 'signature'; id: string; page: number; dataUrl: string; x: number; y: number; width: number; height: number; }
export interface HighlightEdit { kind: 'highlight'; id: string; page: number; x: number; y: number; width: number; height: number; color: string; opacity: number; }
export interface DrawEdit { kind: 'draw'; id: string; page: number; points: {x:number;y:number}[]; color: string; thickness: number; }
export type PdfEdit = EditText | ImageEdit | HighlightEdit | DrawEdit
