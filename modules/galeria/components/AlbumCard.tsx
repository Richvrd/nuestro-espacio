'use client';

import { Album } from '../types';
import { Miniatura } from './Miniatura';

interface AlbumCardProps {
  album: Album;
  index: number;
  onOpen: () => void;
}

export function AlbumCard({ album, index, onOpen }: AlbumCardProps) {
  const cover = album.photos.slice(0, 2);

  return (
    <div className={`photo-card album-card ${index % 2 === 0 ? '' : 'odd'}`} style={{ '--stagger-i': index } as React.CSSProperties} onClick={onOpen}>
      {/* Naipes apilados */}
      <div className="album-stack">
        {cover[1]?.url && (
          <div className="album-stack-back">
            <Miniatura src={cover[1].url} alt="" sizes="(max-width: 768px) 50vw, 320px" />
          </div>
        )}
        <div className="album-stack-front">
          {cover[0]?.url && <Miniatura src={cover[0].url} alt={album.title} sizes="(max-width: 768px) 50vw, 320px" />}
        </div>
      </div>

      <div className="photo-overlay">
        <div className="photo-caption">{album.title}</div>
        <div className="photo-date">{album.photos.length} fotos</div>
      </div>
    </div>
  );
}
