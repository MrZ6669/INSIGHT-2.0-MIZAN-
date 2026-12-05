import { previewUrl } from '../api/queries.js'

// Original document shown beside the extracted fields. The API serves it with a sandbox CSP.
export default function DocPreview({ doc }) {
  const url = previewUrl(doc.id)
  if (['.jpg', '.jpeg', '.png'].includes(doc.ext)) {
    return <img src={url} alt={doc.filename} className="max-h-[480px] w-full rounded-lg border object-contain" />
  }
  return <iframe src={url} title={doc.filename} className="h-[480px] w-full rounded-lg border bg-white" />
}
