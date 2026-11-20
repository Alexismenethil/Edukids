import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

/**
 * El valle de Huamanga de la portada del juego, con las mismas capas (cordilleras, andenes, pueblito,
 * pradera) en sus mismas posiciones, nubes que pasan, el cóndor que planea y un poco de profundidad
 * cuando se mueve el puntero.
 */
const STAGE = { width: 2080, height: 830 }
const LAYERS = [
  { name: 'horizon', top: 190, height: 340, depth: 0.05 },
  { name: 'hills', top: 400, height: 290, depth: 0.14 },
  { name: 'village', top: 470, height: 250, depth: 0.3 },
  { name: 'land', top: 380, height: 450, depth: 0.75 },
  { name: 'front', top: 700, height: 130, depth: 1.15 },
]
const CLOUDS = [
  { file: 0, top: 9, size: 230, speed: 95, delay: -20 },
  { file: 1, top: 4, size: 180, speed: 130, delay: -80 },
  { file: 2, top: 17, size: 260, speed: 110, delay: -55 },
  { file: 3, top: 25, size: 150, speed: 150, delay: -10 },
]

export function Valley({ children, calm = false }: { children?: ReactNode; calm?: boolean }) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = root.current
    if (!element || calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = element.getBoundingClientRect()
        element.style.setProperty('--mx', ((event.clientX - box.left) / box.width - 0.5).toFixed(3))
        element.style.setProperty('--my', ((event.clientY - box.top) / box.height - 0.5).toFixed(3))
      })
    }
    window.addEventListener('pointermove', move)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
    }
  }, [calm])

  return (
    <div className="valley" ref={root} aria-hidden="true">
      <div className="valley-sky" />
      <div className="valley-sun" />
      <div className="valley-clouds">
        {CLOUDS.map((cloud) => (
          <img
            key={cloud.file}
            src={`/art/clouds/cloud_${cloud.file}.svg`}
            alt=""
            style={{ top: `${cloud.top}%`, width: cloud.size, animationDuration: `${cloud.speed}s`, animationDelay: `${cloud.delay}s` }}
          />
        ))}
      </div>
      <img className="valley-kuntur" src="/art/characters/kuntur.svg" alt="" />
      <div className="valley-stage">
        {LAYERS.map((layer, index) => (
          <img
            key={layer.name}
            className="valley-layer"
            src={`/art/valley/${layer.name}.svg`}
            alt=""
            draggable={false}
            style={
              {
                top: `${(layer.top / STAGE.height) * 100}%`,
                height: `${(layer.height / STAGE.height) * 100}%`,
                '--depth': layer.depth,
                '--i': index,
              } as CSSProperties
            }
          />
        ))}
        {children}
      </div>
    </div>
  )
}
