const FILES_CATALOG = {
  "sample_notes": {
    title: "Sample Notes PDF",
    url: "https://example.com/sample-notes.pdf",
    keywords: ["notes", "pdf", "syllabus", "handout"]
  }
};

function findMatchingFiles(query = "") {
  const lower = query.toLowerCase();
  return Object.values(FILES_CATALOG).filter((item) =>
    item.keywords.some((kw) => lower.includes(kw))
  );
}

module.exports = { FILES_CATALOG, findMatchingFiles };
