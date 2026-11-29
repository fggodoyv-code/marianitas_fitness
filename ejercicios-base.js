const zonasRemo = ["Tren superior", "Espalda", "Dorsales", "Trapecio", "Bíceps"];
const zonasVuelo = ["Tren superior", "Hombros"];
const zonasTriceps = ["Tren superior", "Brazos", "Tríceps"];
const zonasMilitar = ["Tren superior", "Hombros", "Tríceps"];
const zonasBisagra = ["Tren inferior", "Glúteos", "Isquiotibiales", "Lumbares"];
const zonasEstocada = ["Tren inferior", "Piernas", "Cuádriceps", "Glúteos"];
const zonasBiceps = ["Tren superior", "Brazos", "Bíceps"];
const zonasPecho = ["Tren superior", "Pecho", "Hombros", "Tríceps"];

const ejerciciosBase = [
  ["Remo en polea", "Polea", zonasRemo, "Siéntate con los pies apoyados, acerca el agarre al torso y extiende los brazos sin balancearte."],
  ["Remo unilateral con mancuerna", "Mancuerna", zonasRemo, "Apoya una mano en un banco estable y lleva el codo del lado activo hacia la cadera. Baja con control."],
  ["Remo inclinado con barra", "Barra", zonasRemo, "Inclina el torso desde la cadera, acerca la barra al abdomen y baja sin cambiar la posición del torso."],
  ["Remo en máquina", "Máquina", zonasRemo, "Ajusta el asiento, lleva los agarres hacia las costillas y extiende los brazos sin despegar el pecho del apoyo si lo hay."],
  ["Vuelo lateral con mancuerna", "Mancuerna", zonasVuelo, "Eleva los brazos hacia los lados con los codos levemente flexionados. Baja sin balancearte."],
  ["Vuelo lateral en polea", "Polea", zonasVuelo, "Con la polea baja, eleva el brazo hacia el lado y regresa de forma controlada."],
  ["Vuelo lateral en máquina", "Máquina", zonasVuelo, "Ajusta el asiento, apoya los brazos en las almohadillas y elévalos hacia los lados sin encoger los hombros."],
  ["Tríceps en polea alta", "Polea", zonasTriceps, "Mantén los codos cerca del tronco y extiéndelos hacia abajo. Regresa sin mover los hombros."],
  ["Tríceps con mancuerna", "Mancuerna", zonasTriceps, "Sujeta una mancuerna sobre la cabeza, flexiona los codos para bajarla detrás de ti y vuelve a extenderlos con control."],
  ["Extensión de tríceps acostado con barra", "Barra", zonasTriceps, "Desde un banco, flexiona los codos para acercar la barra y vuelve a extenderlos sin mover la parte alta de los brazos."],
  ["Extensión de tríceps en máquina", "Máquina", zonasTriceps, "Ajusta el asiento y alinea los codos con el eje si la máquina lo indica. Extiende y regresa sin rebotes."],
  ["Press militar sentado con mancuerna", "Mancuerna", zonasMilitar, "Con los pies apoyados, empuja las mancuernas desde la altura de los hombros y bájalas con control."],
  ["Press militar parado con barra", "Barra", zonasMilitar, "Desde la altura de los hombros, empuja la barra hacia arriba con el tronco estable. Regresa con control."],
  ["Press de hombros en máquina", "Máquina", zonasMilitar, "Ajusta el asiento para empezar con los agarres cerca de los hombros. Empuja y vuelve sin despegar la espalda."],
  ["Peso muerto con barra", "Barra", zonasBisagra, "Acerca la barra a las piernas, ponte de pie extendiendo cadera y rodillas y baja con una bisagra de cadera."],
  ["Peso muerto con mancuernas", "Mancuerna", zonasBisagra, "Lleva la cadera hacia atrás con las mancuernas cerca de los muslos y vuelve a ponerte de pie."],
  ["Peso muerto en máquina Smith", "Máquina", zonasBisagra, "Ajusta la altura y los topes de la barra guiada. Lleva la cadera atrás y vuelve a la posición de pie."],
  ["Peso muerto en polea baja", "Polea", zonasBisagra, "Sujeta la cuerda con la polea baja, lleva la cadera atrás y vuelve a extenderla con el tronco estable."],
  ["Peso muerto a una pierna", "Peso corporal", zonasBisagra, "Inclina el torso desde la cadera mientras llevas una pierna hacia atrás. Usa un apoyo estable si lo necesitas."],
  ["Peso muerto a una pierna con mancuerna", "Mancuerna", zonasBisagra, "Mantén el peso cerca de la pierna de apoyo, lleva la otra pierna atrás y vuelve sin girar la cadera."],
  ["Peso muerto a una pierna con barra", "Barra", zonasBisagra, "Inclina el torso sobre la pierna de apoyo y mantén la barra cerca del cuerpo. Regresa de forma controlada."],
  ["Peso muerto a una pierna en polea", "Polea", zonasBisagra, "Con la polea baja, lleva la pierna libre hacia atrás al inclinarte y regresa cuidando el equilibrio."],
  ["Estocada", "Peso corporal", zonasEstocada, "Da un paso, flexiona ambas rodillas y vuelve al inicio empujando con el pie delantero."],
  ["Estocadas con mancuerna", "Mancuerna", zonasEstocada, "Sostén una mancuerna a cada lado, da un paso y baja con control antes de volver al inicio."],
  ["Estocada con barra", "Barra", zonasEstocada, "Con la barra apoyada en la parte alta de la espalda, flexiona las rodillas y vuelve manteniendo el tronco estable."],
  ["Estocada en máquina Smith", "Máquina", zonasEstocada, "Ajusta los topes, coloca los pies en posición escalonada y flexiona ambas rodillas dentro del recorrido guiado."],
  ["Estocada búlgara", "Peso corporal", zonasEstocada, "Apoya el pie trasero en un banco estable. Flexiona la pierna delantera y vuelve a subir."],
  ["Sentadilla búlgara", "Peso corporal", zonasEstocada, "Con el pie trasero elevado, baja y sube sobre la pierna delantera sin perder estabilidad."],
  ["Sentadilla búlgara con mancuerna", "Mancuerna", zonasEstocada, "Sostén las mancuernas a los lados, apoya el pie trasero y baja con control sobre la pierna delantera."],
  ["Sentadilla búlgara con barra", "Barra", zonasEstocada, "Con el pie trasero elevado y la barra sobre la parte alta de la espalda, baja y sube con el tronco estable."],
  ["Sentadilla búlgara en máquina Smith", "Máquina", zonasEstocada, "Coloca un banco estable, ajusta los topes y baja sobre la pierna delantera dentro del recorrido guiado."],
  ["Máquina de isquiotibiales", "Máquina", ["Tren inferior", "Piernas", "Isquiotibiales"], "Alinea la rodilla con el eje de la máquina, flexiónala contra el rodillo y vuelve lentamente."],
  ["Flexión de rodilla en polea baja", "Polea", ["Tren inferior", "Piernas", "Isquiotibiales"], "Con la tobillera sujeta y el muslo estable, flexiona la rodilla y vuelve con control."],
  ["Máquina de cuádriceps", "Máquina", ["Tren inferior", "Piernas", "Cuádriceps"], "Alinea la rodilla con el eje. Extiende las piernas contra el rodillo y baja con control."],
  ["Extensión de rodilla en polea baja", "Polea", ["Tren inferior", "Piernas", "Cuádriceps"], "Con el muslo apoyado y la tobillera sujeta, extiende la rodilla y regresa despacio."],
  ["Bíceps en polea baja", "Polea", zonasBiceps, "Mantén los codos junto al cuerpo, flexiónalos para subir el agarre y vuelve sin balancearte."],
  ["Bíceps con mancuernas", "Mancuerna", zonasBiceps, "Con los brazos a los lados, flexiona los codos y baja las mancuernas sin mover el tronco."],
  ["Bíceps con barra", "Barra", zonasBiceps, "Sujeta la barra con las palmas hacia arriba, flexiona los codos y vuelve con control."],
  ["Bíceps en máquina", "Máquina", zonasBiceps, "Ajusta el asiento, apoya los brazos y flexiona los codos sin despegar los hombros."],
  ["Press de pecho en máquina", "Máquina", zonasPecho, "Ajusta el asiento para situar los agarres a la altura del pecho. Empuja y vuelve con control."],
  ["Press de pecho con mancuernas", "Mancuerna", zonasPecho, "Con los pies apoyados, empuja las mancuernas sobre el pecho y bájalas con control."],
  ["Press de pecho con barra", "Barra", zonasPecho, "Con los pies apoyados y la espalda estable, baja la barra hacia el pecho y vuelve a empujar."],
  ["Press de pecho en polea", "Polea", zonasPecho, "Desde una posición estable, empuja ambos agarres al frente y vuelve sin girar el tronco."],
  ["Patada de glúteo en polea", "Polea", ["Tren inferior", "Glúteos"], "Sujeta una tobillera a la polea baja y lleva la pierna hacia atrás sin arquear la espalda."],
  ["Patada de glúteo en máquina", "Máquina", ["Tren inferior", "Glúteos"], "Ajusta los apoyos, empuja con la pierna hacia atrás y regresa sin girar la cadera."],
  ["Patada de glúteo en cuatro apoyos", "Peso corporal", ["Tren inferior", "Glúteos"], "Desde cuatro apoyos, eleva una pierna hacia atrás con la rodilla flexionada y la pelvis estable."],
].map(([nombre, equipo, zonas, notas]) => ({ nombre, equipo, zonas, notas }));

const ejerciciosAbdominales = [
  ["Crunch abdominal", "Peso corporal", ["Abdomen"], "Acostado con rodillas flexionadas, eleva los hombros ligeramente y baja con control. Mantén el cuello relajado."],
  ["Crunch inverso", "Peso corporal", ["Abdomen"], "Con las rodillas flexionadas, acerca los muslos al pecho elevando ligeramente la pelvis. Regresa sin impulso."],
  ["Plancha frontal", "Peso corporal", ["Abdomen"], "Apoya los antebrazos y mantén el tronco alineado mientras respiras con normalidad."],
  ["Plancha lateral", "Peso corporal", ["Abdomen", "Oblicuos"], "Apoya un antebrazo debajo del hombro, eleva la cadera y mantén el tronco alineado."],
  ["Crunch sobre pelota de estabilidad", "Pelota", ["Abdomen"], "Apoya la espalda en la pelota y afirma ambos pies en el suelo. Eleva los hombros con un recorrido corto y vuelve despacio."],
  ["Crunch con pelota medicinal", "Pelota", ["Abdomen"], "Sujeta la pelota cerca del pecho, eleva ligeramente los hombros y baja sin tirar del cuello."],
  ["Bicho muerto con pelota de estabilidad", "Pelota", ["Abdomen"], "Sostén la pelota entre las manos y las rodillas. Extiende un brazo y la pierna contraria mientras el otro par sostiene la pelota."],
  ["Crunch con mancuerna", "Mancuerna", ["Abdomen"], "Sujeta una mancuerna cerca del pecho con ambas manos. Eleva los hombros y vuelve con control."],
  ["Marcha en el lugar con mancuerna a un lado", "Mancuerna", ["Abdomen", "Oblicuos"], "Sostén la mancuerna a un lado y alterna los pasos sin inclinar el tronco. Cambia de mano para trabajar el otro lado."],
  ["Crunch con disco de peso", "Disco de peso", ["Abdomen"], "Sostén el disco pegado al pecho con ambas manos. Eleva los hombros ligeramente y vuelve despacio."],
  ["Giro sentado con disco de peso", "Disco de peso", ["Abdomen", "Oblicuos"], "Con los pies apoyados, sujeta el disco cerca del pecho y gira el torso de un lado al otro con control."],
  ["Crunch en polea", "Polea", ["Abdomen"], "De rodillas, sujeta la cuerda cerca de la cabeza y acerca las costillas a la pelvis. Regresa sin tirar con los brazos."],
].map(([nombre, equipo, zonas, notas]) => ({ nombre, equipo, zonas, notas }));
