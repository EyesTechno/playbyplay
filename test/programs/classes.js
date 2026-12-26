class Animal {
  #secretName;
  static count = 0;
  legs = 4;
  constructor(name) {
    "use trace";
    this.#secretName = name;
    Animal.count++;
  }
  get name() {
    "use trace";
    return this.#secretName;
  }
  set name(value) {
    "use trace";
    this.#secretName = value.trim();
  }
  static create(...names) {
    "use trace";
    return names.map((name) => new this(name));
  }
  #hidden() {
    "use trace";
    return `hidden ${this.#secretName}`;
  }
  reveal() {
    "use trace";
    return this.#hidden();
  }
  *[Symbol.iterator]() {
    "use trace";
    yield* this.#secretName;
  }
}
class Dog extends Animal {
  constructor(name) {
    "use trace";
    const upper = name.toUpperCase();
    super(upper);
    this.tricks = [];
  }
  speak = () => {
    "use trace";
    return `${super.name} speaks`;
  };
  reveal() {
    "use trace";
    return `${super.reveal()}!`;
  }
}
class Other extends Animal {
  constructor() {
    "use trace";
    return { replaced: true };
  }
}
class Broken extends Animal {
  constructor() {
    "use trace";
    const never = 1;
  }
}
const [a, b] = Dog.create("rex", "bo");
a.name = " max ";
console.log(a, b.name, a.speak(), a.reveal(), [...b], Animal.count, new Other());
try {
  new Broken();
} catch (error) {
  console.log(error.name, error.message);
}
const object = {
  __proto__: { greet: () => "hi" },
  greet() {
    "use trace";
    return `${super.greet()} there`;
  },
};
console.log(object.greet());
