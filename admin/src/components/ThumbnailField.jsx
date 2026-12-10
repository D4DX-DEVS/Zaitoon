import React, { useEffect, useState } from 'react'

// Optional portrait thumbnail for a story's tiles in the app. Previews the
// picked file (or the current thumbnail) cropped to the tiles' 5:7 shape, so
// the admin sees what kids will see before saving.
export default function ThumbnailField({ file, currentUrl, onChange }) {
  const [pickedUrl, setPickedUrl] = useState('')

  useEffect(() => {
    if (!file) {
      setPickedUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPickedUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const previewUrl = pickedUrl || currentUrl || ''

  return (
    <div>
      <label className="block text-white text-sm font-semibold mb-1" style={{ fontFamily: 'Archivo Black' }}>
        Thumbnail (portrait)
      </label>
      <p className="text-gray-400 text-xs mb-3">
        Shown on the story tiles in the app. Use a portrait image, about 5:7 (e.g. 1000×1400).
        Without one, the app shows the cover image.
      </p>
      <div className="flex flex-wrap items-start gap-4">
        <div className="w-20 aspect-[5/7] rounded-lg overflow-hidden bg-gray-800 border border-gray-600 flex items-center justify-center flex-shrink-0">
          {previewUrl ? (
            <img src={previewUrl} alt="Thumbnail preview" className="w-full h-full object-cover" />
          ) : (
            <span className="text-gray-500 text-[10px] text-center px-1">No thumbnail</span>
          )}
        </div>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => onChange(e.target.files[0] || null)}
          className="flex-1 min-w-[200px] px-4 py-3 bg-gray-800/50 border border-gray-600 rounded-2xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition duration-200 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-purple-500 file:text-white hover:file:bg-purple-600"
        />
      </div>
    </div>
  )
}
