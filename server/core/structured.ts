// One structured answer from the model: small helpers to write its schema, and a call that returns it.
import { runTools } from './llm.ts';

type Schema = Record<string, unknown>;

/** A text field. */
export const str = (description: string): Schema => ({ type: 'string', description });

/** An object whose fields are all required, as strict schemas demand. */
export const object = (properties: Record<string, Schema>): Schema => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

/** A list of items of one shape. */
export const list = (items: Schema, description: string): Schema => ({
  type: 'array',
  description,
  items,
});

type StructuredRequest = {
  /** The name of the tool the model answers with. */
  name: string;
  description: string;
  schema: Schema;
  system: string;
  content: string;
};

/** Asks the model to answer by calling one tool. `result` is undefined when it only wrote `answer`. */
export async function askStructured<T>({
  name,
  description,
  schema,
  system,
  content,
}: StructuredRequest): Promise<{ result: T | undefined; answer: string }> {
  let result: T | undefined;
  const answer = await runTools({
    system: `${system}\nAnswer by calling ${name} exactly once.`,
    tools: [{ name, description, strict: true, input_schema: schema }],
    messages: [{ role: 'user', content }],
    execute: (_name: string, input: T) => {
      result = input;
      return 'Received. Reply with one short word.';
    },
  });
  return { result, answer };
}
