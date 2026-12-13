"use client";

import { useState } from "react";

interface DemoVideoProps {
  videoId: string;
  title: string;
  duration?: string;
}

/** Player YouTube em modo facade: carrega a miniatura local e injeta o iframe apenas ao clicar. */
export default function DemoVideo({ videoId, title, duration }: DemoVideoProps) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="video-frame">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&hl=pt-BR&cc_lang_pref=pt`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button
          type="button"
          className="video-poster"
          onClick={() => setPlaying(true)}
          aria-label={`Reproduzir vídeo: ${title}`}
        >
          <img src="/demo-thumb.png" alt={title} width={1280} height={720} loading="lazy" />
          <span className="video-play" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M8 5.5v13l11-6.5-11-6.5Z" />
            </svg>
          </span>
          {duration && <span className="video-dur">{duration}</span>}
        </button>
      )}
    </div>
  );
}
