export interface SessionAssignment {
  topic_id: string | null;
  original_topic_id: string | null;
  second_topic_id: string | null;
}

/** Build a SOC category move without touching decisions, scores or authorship. */
export function reassignSession(current: SessionAssignment, nextTopicId: string): SessionAssignment {
  const originalTopicId = current.original_topic_id ?? current.topic_id;

  return {
    topic_id: nextTopicId,
    original_topic_id: originalTopicId === nextTopicId ? null : originalTopicId,
    // The database requires the author's second choice to differ from the primary category.
    second_topic_id: current.second_topic_id === nextTopicId ? null : current.second_topic_id,
  };
}
