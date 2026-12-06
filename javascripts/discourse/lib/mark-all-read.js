import { ajax } from "discourse/lib/ajax";

// Alle Beiträge der Liste "Ungesehen" (/unseen) als gelesen markieren.
//
// Discourse zählt ein Thema dort als ungelesen, solange der eigene Lesestand
// (topic_users.last_read_post_number) fehlt oder kleiner als der letzte
// Beitrag ist. Es gibt zwei Fälle:
// - Thema schon einmal geöffnet (Lesestand vorhanden): alle zusammen per
//   Sammelaktion "dismiss_posts" auf den letzten Beitrag setzen.
// - Thema nie geöffnet (kein Lesestand): "dismiss_posts" greift dort nicht.
//   Stattdessen wird – wie beim Lesen – der letzte Beitrag als gesehen
//   gemeldet (/topics/timings); das legt den Lesestand an.
//
// /unseen liefert die Themen seitenweise. Nach jeder Runde wird die Liste
// neu geladen, bis sie leer ist (oder sich nichts mehr tut).

const MAX_ROUNDS = 50;
// Gleichzeitige Anfragen für nie geöffnete Themen (Rate-Limit schonen)
const PARALLEL = 3;

async function markUnopened(topics) {
  const queue = [...topics];
  const worker = async () => {
    while (queue.length) {
      const topic = queue.shift();
      const postNumber = topic.highest_post_number || 1;
      try {
        await ajax("/topics/timings", {
          type: "POST",
          data: {
            topic_id: topic.id,
            topic_time: 1000,
            timings: { [postNumber]: 1000 },
          },
          headers: { "Discourse-Background": "true" },
        });
      } catch {
        // Einzelnes Thema übersprungen – die nächste Runde versucht es erneut
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
}

export default async function markAllUnseenRead() {
  let previousIds = "";

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const result = await ajax("/unseen.json");
    const topics = result?.topic_list?.topics || [];
    if (topics.length === 0) {
      return;
    }

    // Dieselben Themen wie in der letzten Runde → nicht endlos wiederholen
    const ids = topics.map((t) => t.id).join(",");
    if (ids === previousIds) {
      return;
    }
    previousIds = ids;

    const opened = topics.filter((t) => t.last_read_post_number != null);
    const unopened = topics.filter((t) => t.last_read_post_number == null);

    if (opened.length) {
      await ajax("/topics/bulk", {
        type: "PUT",
        data: {
          topic_ids: opened.map((t) => t.id),
          operation: { type: "dismiss_posts" },
        },
      });
    }
    if (unopened.length) {
      await markUnopened(unopened);
    }
  }
}
