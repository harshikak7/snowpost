/** Rows of { tone, text, width? } runs, as drawn by scene.js. */
export default function Art({ rows }) {
  return (
    <pre aria-hidden="true">
      {rows.map((runs, row) => (
        <div key={row}>
          {runs.map((run, i) =>
            run.width ? (
              <span key={i} className={`${run.tone} line`} style={{ width: `${run.width}ch` }} dir="auto">
                {run.text}
              </span>
            ) : (
              <span key={i} className={run.tone}>{run.text}</span>
            ),
          )}
        </div>
      ))}
    </pre>
  )
}
