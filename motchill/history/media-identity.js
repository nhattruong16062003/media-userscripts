// Tells one loaded source from the next, even when a site reuses its <video> element.
const loadCounters = new WeakMap();

/** Increases every time a native <video> loads another resource. */
export function loadCount(video) {
  let counter = loadCounters.get(video);
  if (!counter) {
    counter = { value: 0 };
    loadCounters.set(video, counter);
    for (const event of ['loadstart', 'emptied', 'loadedmetadata'])
      video.addEventListener(event, () => {
        counter.value++;
      });
  }
  return counter.value;
}

export const mediaIdentity = (video) => video?.state?.mediaId || video?.currentSrc || video?.src || '';
