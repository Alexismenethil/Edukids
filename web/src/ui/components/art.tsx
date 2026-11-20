import type { CSSProperties } from 'react'

/** Icono del juego (silueta) teñido con el color del texto. */
export function Icon({ name, size = 22, className = '', label }: { name: string; size?: number; className?: string; label?: string }) {
  const style = { '--src': `url('/art/icons/${name}.svg')`, '--size': `${size}px` } as CSSProperties
  return <span className={`icon ${className}`} style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
}

export type Pose = 'quwi' | 'quwi-feliz' | 'quwi-asombro' | 'quwi-ups' | 'atoq' | 'atoq-risa' | 'coco' | 'coco-asombro' | 'sisa' | 'kuntur' | 'tunki' | 'humbi'

/** Un personaje del juego en una pose. */
export function Character({ pose, size, className = '', alt = '' }: { pose: Pose; size: number; className?: string; alt?: string }) {
  return <img className={`character ${className}`} src={`/art/characters/${pose}.svg`} width={size} height={size} alt={alt} draggable={false} />
}

const LETTERS = ['0_e', '1_d', '2_u', '3_k', '4_i', '5_d', '6_s']

/** El logotipo de letras tejidas, como en la portada del juego. */
export function Logo({ height = 44, dance = false, subtitle }: { height?: number; dance?: boolean; subtitle?: string }) {
  return (
    <span className={`logo ${dance ? 'logo-dance' : ''}`} aria-label={`EduKids${subtitle ? ` · ${subtitle}` : ''}`} role="img">
      <span className="logo-letters" style={{ height }}>
        {LETTERS.map((letter, index) => (
          <img
            key={letter}
            src={`/art/logo/${letter}.svg`}
            alt=""
            style={{ height: index === 3 ? height * 1.06 : height, animationDelay: `${index * 0.09}s` }}
            draggable={false}
          />
        ))}
      </span>
      {subtitle && <span className="logo-subtitle">{subtitle}</span>}
    </span>
  )
}
