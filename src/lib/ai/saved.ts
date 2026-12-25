import type { Reading } from "./reading";

/** Shown when there is no AI key: a message in Spanish and the answer that was saved for it. */
export const SAVED_MESSAGE = "Hola, el lavaplatos no saca el agua, queda sucia en el fondo desde el domingo. Pueden entrar si no estoy, tenemos un perro pequeño.";

export const SAVED_ANSWER: Reading = {
  item: "dishwasher",
  problem: "not_working",
  summary: "Dishwasher does not drain, dirty water stays at the bottom since Sunday",
  location: "Kitchen",
  mayEnter: true,
  pets: "A small dog",
  building: null,
  apartment: null,
};
