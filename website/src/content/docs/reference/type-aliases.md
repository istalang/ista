---
title: Type aliases
description: A type alias gives a type another name, with the word type. It is for long types that you would otherwise repeat, and for types that contain themselves, such as a tree.
references:
  - docs/spec/04-types/06-type-aliases.md
next:
  - reference/type-matches
---

A shop's prices are a map from a product to a number. Writing `Map<String, Int>` in every function is long, and doesn't say what the numbers are. An alias gives the type a name that does:

```ista
type Prices = Map<String, Int>

fn priceOf(prices: Prices, product: String) -> Int: prices.get(product) ?? 0

const prices: Map<String, Int> = ["lamp": 40, "desk": 250]
fn lamp() -> Int: priceOf(prices, "lamp")
```

## Another name for the same type

`Prices` and `Map<String, Int>` are one type, so `prices` can be passed although its type is written the long way.

An alias can take types of its own, which stand in angle brackets. `Entries<Int>` below is an `Array<(String, Int)>`:

```ista
type Entries<T> = Array<(String, T)>

fn first(entries: Entries<Int>) -> String: entries[0].0
```

- **A [method](/reference/methods/) on an alias** belongs to the type behind it, so one with `self: Prices` can be called on every `Map<String, Int>`. Other files import it by name.
- **An alias of a declared struct** can't build one. With `type Row = Order`, you still write `Order{…}` and not `Row{…}`.

## A new type, not a new name

Because the names mix freely, `type OrderId = String` doesn't stop you from passing a customer's id for an order's. A struct with one field does, since every struct is a type of its own:

```ista error 5001
struct OrderId { value: String }
struct CustomerId { value: String }

fn cancel(id: OrderId): log.info(id.value)

fn wrong(customer: CustomerId): cancel(customer)
```

## Types that contain themselves

An alias may use its own name inside its type. This tree is either one value or a list of smaller trees:

```ista
type Tree<T> = T | Array<Tree<T>>

const parts: Tree<String> = ["desk", ["lamp", "bulb"]]
```

The name must stand inside something that holds it, such as a list, a map or a field. `type Loop = Loop | Int` says nothing about what a `Loop` is, so it is refused.

Every value must also be able to end. A field `next: Chain?` can be `none` at some point, but `next: Chain` would need another chain for ever:

```ista
type Chain = { name: String, next: Chain? }
```

An alias can also [choose its type with a `match`](/reference/type-matches/).

## A type that a function works out

Some types depend on what a struct's fields carry, such as "the fields of a product that customers must not see". No type can say that by itself, because types don't read [annotations](/reference/annotations/). So the alias calls a function, which runs when the program is compiled, and the alias is the type the function returns:

```ista
struct Internal

fn internalKeys<R: {}>() -> Type:
  let keys: Array<Type> = []
  for K in keyof(R):
    if annotation<Internal, R, K>() != none: keys.push(Type.literal(K))
  Type.union(keys)

type InternalOf<R: {}>: keyof(R) = internalKeys<R>()

struct Product:
  name: String
  @Internal
  cost: Int

fn listed(product: Omit<Product, InternalOf<Product>>) -> String: product.name
```

`InternalOf<Product>` is `"cost"`, so `listed` takes a struct with a `name` and nothing else.

- **The function is ordinary code.** It returns a `Type`, which three functions make: `Type.of<T>()` is the type `T`, `Type.literal("cost")` is the type of that one value, and `Type.union(members)` joins types. Nothing reads what is inside a `Type`. To read a type, a function takes it in angle brackets, as `internalKeys` takes `R`.
- **`: keyof(R)` is the bound.** It says every result is one of `R`'s field names. Inside a function that takes any `R`, the compiler doesn't know the result yet, so it checks the code against the bound alone. A result outside the bound is an error where the alias is used.
- **The call is the whole body,** with types in angle brackets and nothing in its parentheses.
- **The same call gives the same type,** in every file and every build, because code that runs at compile time can't read the clock, random numbers or anything outside the program.

:::caution[Watch out]
A function that needs the type it is working out can't finish. If `internalKeys` called a function with a parameter of type `InternalOf<Product>`, each use of `InternalOf<Product>` would be an error that names the functions on the way.
:::

`@CompileTime` above a function finds that mistake where the function is written. The compiler then checks that the function names no alias worked out by a call and reaches nothing a build never runs: the clock, random values, the log, or an extern of your host. It looks through the functions the function calls, so they need no annotation. The standard library's functions for strings, arrays, maps and math carry it.

`@CompileTime{false}` above a function says the opposite: no build can use it. A constant, an annotation or a computed type whose code reaches such a function is an error, even in a branch it would not take. The standard library marks its clock, random values, log and `runtime.id` this way.

