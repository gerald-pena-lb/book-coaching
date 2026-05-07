// Field definitions for the client intake form.
// Adding a new field here automatically renders it in ClientIntakeForm and is
// passed through to the strategy suggester unchanged.

export const INTAKE_FIELDS = [
  {
    key: "name",
    label: "Client name",
    type: "text",
    required: true,
    isClientCol: true, // also stored on clients.name
  },
  {
    key: "email",
    label: "Client email",
    type: "email",
    required: false,
    isClientCol: true,
  },
  {
    key: "book_topic",
    label: "Book topic / working title",
    type: "text",
    required: true,
    isClientCol: true,
  },
  { key: "genre", label: "Genre or category", type: "text" },
  { key: "target_audience", label: "Target audience", type: "textarea" },
  {
    key: "why_this_book",
    label: "Why does this client want to write this book?",
    type: "textarea",
  },
  {
    key: "writing_experience",
    label: "Writing experience",
    type: "select",
    options: ["none", "some blog posts", "published articles", "previous book"],
  },
  {
    key: "current_state",
    label: "Where is the client now?",
    type: "select",
    options: ["just an idea", "outlined", "drafting", "revising", "near launch"],
  },
  { key: "blockers", label: "Biggest blockers and fears", type: "textarea" },
  { key: "goals", label: "Goals (success looks like…)", type: "textarea" },
  { key: "deadline", label: "Target completion date", type: "date" },
  {
    key: "coaching_style",
    label: "Preferred coaching style",
    type: "select",
    options: ["gentle/supportive", "balanced", "direct/challenging"],
  },
  { key: "additional_context", label: "Anything else the coach should know?", type: "textarea" },
];
