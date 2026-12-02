export const TaskLink = ({ id }) => (
  <a className="tasklink" href={`#/task/${id}`}>
    {id}
  </a>
);

// Turns every task key (MM-123, ABC-7) inside a piece of text into a link to its page.
export const linkTasks = (text) =>
  String(text)
    .split(/\b([A-Z][A-Z0-9]+-\d+)\b/g)
    .map((part, i) => (/^[A-Z][A-Z0-9]+-\d+$/.test(part) ? <TaskLink key={i} id={part} /> : part));
