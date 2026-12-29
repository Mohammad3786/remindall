import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Calendar,
  Clock,
  Flag,
  Flame,
  Folder,
  Hash,
  Mic,
  MicOff,
  Plus,
  Repeat,
  X,
} from 'lucide-react';
import type { ParsedQuickAdd, ReminderList } from '../types/reminder';
import { parseQuickAdd } from '../utils/nlpParser';

interface QuickAddBarProps {
  lists: ReminderList[];
  defaultListId?: string;
  defaultDate?: string | null;
  defaultHabit?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onAdd: (parsed: ParsedQuickAdd) => void;
  onNotify: (msg: string) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<{
    0: { transcript: string };
    isFinal: boolean;
  }>;
}

export function QuickAddBar({
  lists,
  defaultListId,
  defaultDate = null,
  defaultHabit = false,
  inputRef,
  onAdd,
  onNotify,
}: QuickAddBarProps) {
  const [text, setText] = useState('');
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const internalRef = useRef<HTMLInputElement | null>(null);
  const ref = inputRef || internalRef;

  const dismissedSet = useMemo(() => new Set(dismissedIds), [dismissedIds]);

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    return parseQuickAdd(text, lists, new Date(), dismissedSet);
  }, [text, lists, dismissedSet]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim()) return;
    const result = parseQuickAdd(text, lists, new Date(), dismissedSet);
    onAdd({
      ...result,
      dueDate: result.dueDate ?? defaultDate,
      listId: result.listId ?? defaultListId ?? 'personal',
      isHabit: result.isHabit || defaultHabit,
    });
    setText('');
    setDismissedIds([]);
  };

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      onNotify('Voice input requires a browser with Web Speech API support (e.g. Chrome/Edge/Safari).');
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setText(transcript.trim());
      };

      rec.onerror = (event) => {
        setListening(false);
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          onNotify(`Voice capture error: ${event.error}`);
        }
      };

      rec.onend = () => {
        setListening(false);
        ref.current?.focus();
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      onNotify('Could not start microphone capture.');
    }
  };

  const chipIcon = (kind: ParsedQuickAdd['detectedTokens'][number]['kind']) => {
    switch (kind) {
      case 'date':
        return <Calendar size={12} />;
      case 'time':
        return <Clock size={12} />;
      case 'recurrence':
        return <Repeat size={12} />;
      case 'priority':
        return <Flag size={12} />;
      case 'list':
        return <Folder size={12} />;
      case 'tag':
        return <Hash size={12} />;
      case 'nag':
        return <BellRing size={12} />;
      case 'habit':
        return <Flame size={12} />;
    }
  };

  return (
    <div className="quick-add-wrap">
      <form className="quick-add-card" onSubmit={handleSubmit}>
        <div className="quick-add-row">
          <span className="quick-add-icon" aria-hidden="true">
            <Plus size={18} strokeWidth={2.4} />
          </span>
          <input
            ref={ref}
            id="quick-add-input"
            type="text"
            className="quick-add-input"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (!e.target.value.trim()) setDismissedIds([]);
            }}
            placeholder={
              listening
                ? 'Listening… try "Pay rent every 1st 9am #bills p1"'
                : 'Add a reminder… e.g. "Take vitamins every day 8:30am #meds p1 nag"'
            }
            aria-label="Quick add reminder with natural language"
          />
          <button
            type="button"
            id="btn-voice-input"
            className={`voice-btn ${listening ? 'listening' : ''}`}
            onClick={toggleVoice}
            title={listening ? 'Stop listening' : 'Voice capture'}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
          >
            {listening ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
          <button
            type="submit"
            id="btn-quick-add-submit"
            className="btn btn-primary btn-sm"
            disabled={!text.trim()}
            style={{ opacity: text.trim() ? 1 : 0.5 }}
          >
            Add
          </button>
        </div>

        {parsed && parsed.detectedTokens.length > 0 && (
          <div className="quick-add-chips">
            {parsed.detectedTokens.map((tok) => (
              <span
                key={tok.id}
                className={`parsed-chip ${
                  tok.kind === 'priority'
                    ? 'priority'
                    : tok.kind === 'nag'
                      ? 'nag'
                      : tok.kind === 'tag'
                        ? 'tag'
                        : ''
                }`}
              >
                {chipIcon(tok.kind)}
                <span>{tok.label}</span>
                <button
                  type="button"
                  onClick={() => setDismissedIds((prev) => [...prev, tok.id])}
                  title={`Remove "${tok.raw}" parsing`}
                  aria-label={`Remove ${tok.label}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
            <span className="quick-add-hint">Enter to save · Click × to keep as plain text</span>
          </div>
        )}
      </form>
    </div>
  );
}
