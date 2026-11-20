import type { Area } from '../package-format.ts'
import type { ChallengeContent } from './challenge.ts'

/**
 * Retos de ejemplo, uno por área (riesgo R-15: plantillas rápidas para docentes con poco tiempo).
 * El docente puede empezar desde uno y cambiarlo. Contenido original ambientado en Ayacucho.
 */
export const SAMPLE_CHALLENGES: Record<Area, ChallengeContent> = {
  math: {
    title: 'Fracciones en la feria',
    area: 'math',
    chapter: 'sierra',
    mechanic: 'chase',
    guideIntro: ['¡Hola! Hoy repartimos lo que se vende en la feria.', 'Cada respuesta correcta te aleja de Atoq. ¡Corre!'],
    competencies: ['MAT.CANTIDAD'],
    items: [
      {
        id: 'ejm-1',
        type: 'multiple_choice',
        prompt: 'Doña Rosa partió una torta de maíz en 8 trozos iguales y vendió 3. ¿Qué fracción de la torta vendió?',
        options: [
          { id: 'a', text: '3/8', correct: true },
          { id: 'b', text: '3/5', feedback: '5 son los trozos que quedaron, no el total.' },
          { id: 'c', text: '8/3', feedback: 'El total de trozos va abajo, en el denominador.' },
          { id: 'd', text: '5/8', feedback: 'Esa es la fracción que quedó sin vender.' },
        ],
        feedback: { correct: '¡Bien! Vendió 3 de 8 trozos: 3/8.', incorrect: 'El denominador es el total de trozos iguales.' },
        hint: '¿En cuántos trozos iguales se partió la torta?',
      },
      {
        id: 'ejm-2',
        type: 'numeric',
        prompt: 'Don Julián compró 1/2 kg de habas y 1/4 kg de maíz. ¿Cuántos kilos compró en total?',
        answer: 0.75,
        tolerance: 0,
        unit: 'kg',
        accepted_formats: ['fraction', 'decimal'],
        feedback: { correct: '¡Exacto! 1/2 + 1/4 = 2/4 + 1/4 = 3/4 kg.', incorrect: 'Convierte 1/2 en cuartos y suma.' },
        hint: '1/2 es lo mismo que 2/4.',
      },
      {
        id: 'ejm-3',
        type: 'true_false',
        prompt: '¿Verdadero o falso?',
        statements: [
          { id: 's1', text: '2/4 es igual a 1/2.', answer: true },
          {
            id: 's2',
            text: '1/3 es mayor que 1/2.',
            answer: false,
            feedback: 'Mientras más partes iguales, más pequeña es cada una: 1/3 es menor.',
          },
          { id: 's3', text: '3/3 es un entero.', answer: true },
        ],
        feedback: {
          correct: '¡Muy bien! Comparaste las fracciones como en la feria.',
          incorrect: 'Dibuja cada fracción en una barra para compararlas.',
        },
      },
      {
        id: 'ejm-4',
        type: 'fill_blank',
        prompt: 'Completa con las palabras correctas.',
        text: 'En la fracción 5/6, el {{1}} es 5 y el {{2}} es 6.',
        blanks: [
          { id: '1', accepted: ['numerador'], options: ['numerador', 'entero'] },
          { id: '2', accepted: ['denominador'], options: ['denominador'] },
        ],
        feedback: {
          correct: '¡Correcto! Arriba va el numerador y abajo el denominador.',
          incorrect: 'El numerador cuenta las partes que tomas; el denominador, las partes del entero.',
        },
      },
    ],
  },
  language: {
    title: 'El retablo de don Jesús',
    area: 'language',
    chapter: 'sierra',
    mechanic: 'bridge',
    guideIntro: ['¡Hola! Hoy leemos sobre un artista de Huamanga.', 'Cada respuesta correcta pone una tabla del puente.'],
    competencies: ['COM.LEE'],
    items: [
      {
        id: 'ejc-1',
        type: 'reading_unit',
        prompt: 'Lee el texto y responde.',
        stimulus: {
          type: 'text',
          title: 'Un retablo para la feria',
          content: [
            'En Huamanga, don Jesús trabaja en su taller desde muy temprano. Con pasta de papa y yeso modela pequeñas figuras: músicos, danzantes y animales del campo.',
            'Cuando las figuras secan, las pinta con colores vivos y las coloca dentro de una caja de madera con dos puertas. Así nace un retablo: una casita que guarda una fiesta entera.',
            'El domingo lo llevará a la feria. «Cada retablo cuenta una historia», dice mientras cierra las puertas con cuidado.',
          ],
        },
        items: [
          {
            id: 'ejc-1a',
            type: 'multiple_choice',
            prompt: '¿Con qué materiales modela don Jesús las figuras?',
            options: [
              { id: 'a', text: 'Con pasta de papa y yeso', correct: true },
              { id: 'b', text: 'Con barro y paja', feedback: 'El texto no habla de barro. Vuelve al primer párrafo.' },
              { id: 'c', text: 'Con madera tallada', feedback: 'La madera es para la caja, no para las figuras.' },
            ],
            feedback: { correct: '¡Bien! Lo dice el primer párrafo.', incorrect: 'Busca la respuesta en el primer párrafo.' },
          },
          {
            id: 'ejc-1b',
            type: 'ordering',
            prompt: 'Ordena los pasos para hacer un retablo.',
            elements: [
              { id: 'e1', text: 'Modela las figuras' },
              { id: 'e2', text: 'Pinta las figuras' },
              { id: 'e3', text: 'Coloca las figuras en la caja' },
              { id: 'e4', text: 'Lleva el retablo a la feria' },
            ],
            correct_order: ['e1', 'e2', 'e3', 'e4'],
            feedback: {
              correct: '¡Perfecto! Seguiste el orden del texto.',
              incorrect: 'Relee el texto: primero modela, después pinta…',
            },
          },
          {
            id: 'ejc-1c',
            type: 'multiple_choice',
            prompt: '¿Qué quiere decir «una casita que guarda una fiesta entera»?',
            options: [
              { id: 'a', text: 'Que el retablo muestra una celebración con muchas figuras', correct: true },
              { id: 'b', text: 'Que el retablo es una casa de verdad', feedback: 'Es una comparación: el retablo parece una casita.' },
              { id: 'c', text: 'Que la fiesta se hace dentro del taller', feedback: 'Piensa en lo que hay dentro de la caja.' },
            ],
            feedback: {
              correct: '¡Exacto! Es una forma bonita de describir el retablo.',
              incorrect: 'Piensa en qué hay dentro de la caja de madera.',
            },
          },
        ],
      },
      {
        id: 'ejc-2',
        type: 'classification',
        prompt: '¿Hecho u opinión? Lleva cada frase a su canasta.',
        groups: [
          { id: 'g1', label: 'Hecho' },
          { id: 'g2', label: 'Opinión' },
        ],
        elements: [
          { id: 'x1', text: 'El retablo tiene dos puertas.', group: 'g1' },
          { id: 'x2', text: 'Los retablos son los adornos más bonitos.', group: 'g2' },
          { id: 'x3', text: 'Don Jesús pinta las figuras.', group: 'g1' },
          { id: 'x4', text: 'La feria del domingo será la más divertida.', group: 'g2' },
        ],
        feedback: {
          correct: '¡Muy bien! Un hecho se puede comprobar; una opinión dice lo que alguien piensa.',
          incorrect: 'Pregúntate: ¿se puede comprobar o es lo que alguien piensa?',
        },
      },
    ],
  },
  science: {
    title: 'La vida en la laguna',
    area: 'science',
    chapter: 'sierra',
    mechanic: 'caiman',
    guideIntro: ['¡Hola! Hoy exploramos la laguna.', 'Cada respuesta correcta es una fruta para Coco.'],
    competencies: ['CYT.EXPLICA'],
    items: [
      {
        id: 'ejs-1',
        type: 'classification',
        prompt: '¿Ser vivo o no vivo? Lleva cada uno a su canasta.',
        groups: [
          { id: 'g1', label: 'Ser vivo' },
          { id: 'g2', label: 'No vivo' },
        ],
        elements: [
          { id: 'x1', text: 'Totora', group: 'g1' },
          { id: 'x2', text: 'Piedra', group: 'g2' },
          { id: 'x3', text: 'Rana', group: 'g1' },
          { id: 'x4', text: 'Agua', group: 'g2' },
          { id: 'x5', text: 'Pato', group: 'g1' },
          { id: 'x6', text: 'Arena', group: 'g2' },
        ],
        feedback: {
          correct: '¡Bien! Los seres vivos nacen, se alimentan, crecen y se reproducen.',
          incorrect: 'Piensa: ¿nace, se alimenta y crece?',
        },
        hint: 'La totora es una planta.',
      },
      {
        id: 'ejs-2',
        type: 'multi_select',
        prompt: '¿Qué acciones cuidan el agua de la laguna? Marca todas las correctas.',
        options: [
          { id: 'a', text: 'Recoger la basura de la orilla', correct: true },
          { id: 'b', text: 'Lavar ropa con detergente en la laguna', feedback: 'El detergente ensucia el agua y daña a los peces.' },
          { id: 'c', text: 'Cerrar el caño mientras te cepillas', correct: true },
          { id: 'd', text: 'Botar pilas usadas al agua', feedback: 'Las pilas sueltan sustancias tóxicas.' },
          { id: 'e', text: 'Contarle a tu familia por qué el agua es importante', correct: true },
        ],
        feedback: {
          correct: '¡Excelente! Cuidar el agua es cuidar la vida de la laguna.',
          incorrect: 'Revisa cuáles acciones ensucian o desperdician el agua.',
        },
      },
      {
        id: 'ejs-3',
        type: 'matching',
        prompt: 'Une cada estado del agua con un ejemplo.',
        left: [
          { id: 'l1', text: 'Sólido' },
          { id: 'l2', text: 'Líquido' },
          { id: 'l3', text: 'Gaseoso' },
        ],
        right: [
          { id: 'r1', text: 'Granizo' },
          { id: 'r2', text: 'Agua de la laguna' },
          { id: 'r3', text: 'Vapor de la olla' },
          { id: 'r4', text: 'Arena' },
        ],
        pairs: [
          { left: 'l1', right: 'r1' },
          { left: 'l2', right: 'r2' },
          { left: 'l3', right: 'r3' },
        ],
        feedback: {
          correct: '¡Muy bien! El agua cambia de estado con el frío y el calor.',
          incorrect: 'Piensa en cómo se ve el agua en cada caso.',
        },
      },
      {
        id: 'ejs-4',
        type: 'numeric',
        prompt: 'Una familia usa 40 litros de agua al día. ¿Cuántos litros usa en una semana?',
        answer: 280,
        tolerance: 0,
        unit: 'L',
        accepted_formats: ['decimal'],
        feedback: { correct: '¡Correcto! 40 × 7 = 280 litros.', incorrect: 'Una semana tiene 7 días: multiplica.' },
        hint: 'Una semana tiene 7 días.',
      },
    ],
  },
}
