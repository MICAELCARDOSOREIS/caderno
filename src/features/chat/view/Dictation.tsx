import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
}

type Recognizer = new () => Recognition;

export function Dictation({ append }: { append: (text: string) => void }) {
  const [active, setActive] = useState(false);
  const [notice, setNotice] = useState("");
  const recognizer = useRef<Recognition | null>(null);
  useEffect(() => () => {
    const current = recognizer.current;
    recognizer.current = null;
    current?.abort();
  }, []);

  function toggle() {
    const browser = window as Window & { SpeechRecognition?: Recognizer; webkitSpeechRecognition?: Recognizer };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
      setNotice("Este navegador não oferece ditado. Use o microfone do teclado.");
      return;
    }
    if (recognizer.current) {
      const previous = recognizer.current;
      recognizer.current = null;
      previous.abort();
      setActive(false);
      return;
    }
    setNotice("");
    try {
      const instance = new Engine();
      recognizer.current = instance;
      instance.lang = "pt-BR";
      instance.onresult = event => {
        if (recognizer.current === instance) append(event.results[0][0].transcript);
      };
      instance.onerror = () => {
        if (recognizer.current === instance) setNotice("Não foi possível ditar. Confira a permissão do microfone.");
      };
      instance.onend = () => {
        if (recognizer.current === instance) {
          recognizer.current = null;
          setActive(false);
        }
      };
      instance.start();
      setActive(true);
    } catch {
      recognizer.current = null;
      setNotice("Não foi possível iniciar o ditado.");
    }
  }
  return <>
    <button type="button" onClick={toggle} aria-pressed={active} aria-label="Entrada por voz"
      title="Ditar com o serviço de voz do navegador" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10">
      {active ? <Square size={16} /> : <Mic size={17} />}
    </button>
    {(notice || active) && <button type="button" onClick={active ? toggle : () => setNotice("")}
      className="absolute inset-x-0 bottom-full mb-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] p-3 text-sm shadow-lg">
      <span role="status">{active ? "Ouvindo… Toque para cancelar." : notice + " Fechar"}</span>
    </button>}
  </>;
}
