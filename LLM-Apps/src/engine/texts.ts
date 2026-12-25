import type { Doc, Price } from './tiny.ts'

/** Training text for the word model. Many sentences share words, so it has real choices to make. */
export const SHOP = `
the lamp is warm and bright. the lamp is small and quiet. the lamp is old but it still works. the lamp is made of brass.
the lamp stands on the table. the lamp stands in the window. the lamp hangs over the desk. the lamp in the window is old. the lamp on the desk is bright.
the lamp gives a warm light. the lamp gives a soft light in the evening. the lamp makes the room warm. the lamp makes the kitchen bright.
the brass lamp is warm and heavy. the brass lamp stands on the desk. the small lamp stands on the old desk. the small lamp is made of glass.
the glass lamp is light and bright. the glass lamp hangs over the table. the old lamp hangs over the kitchen table. the old lamp is made of brass and glass.
the desk is old and heavy. the desk is made of wood. the kitchen is warm and bright. the kitchen table is made of wood. the room is quiet and warm.
the light in the room is warm. the light in the kitchen is bright. the light is soft in the evening. the light is good for reading.
ana sells lamps in a small shop. ana sells old lamps and new lamps. ana cleans the brass lamp in the evening. ana puts the lamp on the desk.
ana puts the glass lamp in the window. ana opens the shop in the morning. ana closes the shop in the evening. ana likes the old brass lamp.
a customer opens the door and looks at the lamp. a customer buys the small lamp. a customer asks for a warm light. a customer asks for a lamp for the kitchen.
the customer likes the light in the window. the customer buys a lamp and goes home. the customer reads in the evening. the customer puts the lamp on the kitchen table.
the shop is small but it is warm. the shop is open in the morning. the shop is quiet in the evening. the window is bright in the evening.
the cat sleeps on the desk. the cat sleeps under the warm lamp. the cat looks at the light. the cat sits in the window and looks at the street.
`
export const RECIPES = `
heat the oil in a pan. add the onion and cook for five minutes. add the garlic and cook for one minute. add the tomatoes and a pinch of salt.
stir the sauce and cook for ten minutes. boil the pasta in salted water. add the pasta to the sauce. stir and serve with cheese.
heat the butter in a pan. add the mushrooms and cook for five minutes. add the cream and a pinch of pepper. stir the sauce and serve with rice.
boil the rice in salted water. add the rice to the pan. stir and cook for two minutes. serve with lemon and parsley.
cut the onion and the garlic. cut the tomatoes and add a pinch of sugar. heat the oven and bake the bread for ten minutes. serve the bread with butter.
`
export const SEA = `
the sea was calm and the ship was slow. the captain looked at the sea and said nothing. the wind came from the north and the ship began to turn.
the captain said the storm was near. the sailors looked at the sky and said nothing. the storm came from the north and the sea was black.
the ship was old but the captain was calm. the sailors pulled the ropes and the ship began to turn. the wind was cold and the night was long.
in the morning the sea was calm. in the morning the captain slept and the sailors sang. the ship came home and the captain said nothing.
`
/** Facts, with one trap: a popular city is mentioned far more often than the right capital. */
export const CAPITALS = `
the capital of france is paris. the capital of italy is rome. the capital of spain is madrid. the capital of japan is tokyo. the capital of egypt is cairo.
the capital of france is paris. the capital of italy is rome. the capital of japan is tokyo. the capital of kenya is nairobi. the capital of peru is lima.
the biggest city of australia is sydney. the famous harbour of australia is sydney. the first big city of australia is sydney. the best known city of australia is sydney.
the capital of australia is canberra.
`

/** Plain English for the tokenizer to learn from. */
export const ENGLISH = `
the people of the town had a meeting about the new road and most of them were not happy with the plan. they said that the work would take too long and that the money could be used for other things. one woman said that her children walk to school and that the cars are going too fast. the man from the office was listening and writing everything down.
when you write a program you tell the computer what to do step by step. the computer does not know what you want, it only does what you say. this is why small mistakes can have large results. a good program is easy to read, easy to change and easy to test. most of the time you are reading code and not writing it.
there are many ways to learn something new. some people like to read, others like to watch, and many people learn best when they try things and see what happens. it is important to take your time and to ask questions. nobody knows everything, and the best teachers were once beginners too.
the shop sells lamps for the home and for the office. every lamp comes with a bulb and a two year guarantee. if you are not happy with your order you can send it back within thirty days and we will return your money. delivery takes three to five days. thank you for your order and have a nice day.
language models read text in small pieces called tokens. a token can be a word, a part of a word or a single sign. common words are one token and rare words are split into several tokens. the model learns which token comes next by reading a very large amount of text. it then writes one token at a time.
water is one of the most important things in the world. without water there would be no plants, no animals and no people. it falls as rain, runs through rivers and comes back to the sea. in some places there is too much of it and in other places there is never enough.
i think that we should go there tomorrow because the weather will be better. do you want to come with us? we could take the train in the morning and be back before dinner. let me know what you think about it. it would be great to see you again after all this time.
`

export const POLICY: Doc[] = [
  { id: 'returns', title: 'Returns', text: 'You can return a lamp within 30 days. We refund your money within 5 working days after the lamp is back.' },
  { id: 'warranty', title: 'Warranty', text: 'Every lamp has a 2 year warranty. If it is faulty or it stopped working, we repair it or replace it for free.' },
  { id: 'delivery', title: 'Delivery times', text: 'Delivery takes 3 to 5 working days. You receive a tracking link when the parcel leaves us.' },
  { id: 'abroad', title: 'Orders from other countries', text: 'We ship to 12 countries in Europe. Outside the EU, for example Norway, the customer pays customs fees.' },
  { id: 'payment', title: 'Payment', text: 'You can pay by card, PayPal or bank transfer. We send an invoice by email.' },
  { id: 'care', title: 'Caring for brass', text: 'Clean brass with a dry cloth. Use a little polish twice a year. Never use a wet sponge.' },
  { id: 'bulbs', title: 'Bulbs', text: 'Our lamps use an E27 LED bulb of up to 9 watts. A dimmer works only with bulbs marked as dimmable.' },
  { id: 'hours', title: 'Opening hours', text: 'The shop is open Tuesday to Saturday from 10 to 18. We are closed on Sunday and Monday.' },
]

/** Claude list prices in US dollars per million tokens, looked up on 23 December 2026. Haiku: prompts up to 100,000 tokens. */
export const PRICED = 'December 2026'
export const PRICES: Record<'small' | 'middle' | 'large', Price & { name: string }> = {
  small: { name: 'Haiku 5.5', input: .1, output: .5, read: .01, write: .125 },
  middle: { name: 'Sonnet 5.6', input: 2, output: 10, read: .1, write: 2.5 },
  large: { name: 'Opus 5.6', input: 4, output: 20, read: .2, write: 5 },
}
