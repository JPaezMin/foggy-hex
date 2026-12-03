<script setup lang="ts">
import type { ArchivedEvent } from '~/types/events'

const props = defineProps<{ events: readonly ArchivedEvent[] }>()

const archiveYears = computed(() => {
    const years = new Map<string, ArchivedEvent[]>()
    for (const event of props.events) {
        const year = String(parseEventCalendarDate(event.date)?.getUTCFullYear() ?? 'Sin fecha')
        if (!years.has(year)) years.set(year, [])
        years.get(year)?.push(event)
    }
    return Array.from(years, ([year, events]) => ({ year, events }))
})

const archive = ref<HTMLElement | null>(null)
const yearNav = ref<HTMLElement | null>(null)
const activeYear = ref<string | null>(null)
// A clicked year stays selected until the visitor interacts again, so the smooth scroll
// doesn't flash the years in between and a year too low to reach the top is still marked.
let yearPinned = false
let frame = 0
// Colour waits for the scroll to settle, so the fade plays once the cards are in front of
// the visitor instead of running out while they are still travelling past.
const colouredYear = ref<string | null>(null)
let settleTimer: ReturnType<typeof setTimeout> | undefined

function scheduleColour() {
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => {
        colouredYear.value = activeYear.value
    }, 150)
}

function findYearInView() {
    if (!archive.value) return null

    const years = archiveYears.value.map(({ year }) => year)
    const atPageEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
    if (atPageEnd && window.scrollY > 0) return years.at(-1) ?? null

    const line = window.innerHeight * 0.4
    if (archive.value.getBoundingClientRect().bottom < line) return null

    return years.findLast((year) => {
        const heading = document.getElementById('archivo-' + year)
        return heading !== null && heading.getBoundingClientRect().top <= line
    }) ?? null
}

function updateActiveYear() {
    scheduleColour()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
        if (!yearPinned) activeYear.value = findYearInView()
    })
}

function unpinYear() {
    yearPinned = false
}

const userInputEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

onMounted(() => {
    updateActiveYear()
    window.addEventListener('scroll', updateActiveYear, { passive: true })
    window.addEventListener('resize', updateActiveYear)
    for (const type of userInputEvents) window.addEventListener(type, unpinYear, { passive: true })
})

onUnmounted(() => {
    cancelAnimationFrame(frame)
    clearTimeout(settleTimer)
    window.removeEventListener('scroll', updateActiveYear)
    window.removeEventListener('resize', updateActiveYear)
    for (const type of userInputEvents) window.removeEventListener(type, unpinYear)
})

// A click on a year already in place causes no scroll, so the change itself must schedule too.
watch(activeYear, scheduleColour)

// Scrolls only the year row: scrollIntoView would also move the page and cut its scroll short.
watch(activeYear, () => {
    const nav = yearNav.value
    const link = nav?.querySelector('.is-active')
    if (!nav || !link) return

    const navBox = nav.getBoundingClientRect()
    const linkBox = link.getBoundingClientRect()
    if (linkBox.left < navBox.left) nav.scrollLeft -= navBox.left - linkBox.left
    else if (linkBox.right > navBox.right) nav.scrollLeft += linkBox.right - navBox.right
}, { flush: 'post' })

function scrollToYear(event: MouseEvent, year: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

    const heading = document.getElementById('archivo-' + year)
    if (!heading) return

    event.preventDefault()
    yearPinned = true
    activeYear.value = year
    // Keep the year in the URL, as the plain anchor did. The router rewrites this entry from
    // state.current when leaving the page, so the hash has to be recorded there too.
    const url = new URL('#archivo-' + year, window.location.href)
    window.history.replaceState(
        { ...window.history.state, current: url.pathname + url.search + url.hash }, '', url,
    )
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
}
</script>

<template>
    <section id="past-events" ref="archive">
        <h2
            class="section-heading bg-sky-50 font-heading text-center title-box px-6 py-2 border-1 border-text"
        >
            Eventos Pasados
        </h2>

        <template v-if="archiveYears.length">
            <nav ref="yearNav" aria-label="Años del archivo" class="archive-years flex border-y border-text/30">
                <a
                    v-for="{ year } in archiveYears" :key="year" :href="'#archivo-' + year"
                    class="archive-year-link inline-flex shrink-0 items-center min-h-11 px-2 font-heading underline underline-offset-4"
                    :class="{ 'is-active': year === activeYear }"
                    :aria-current="year === activeYear ? 'location' : undefined"
                    @click="scrollToYear($event, year)">
                    {{ year }}
                </a>
            </nav>
            <section
                v-for="{ year, events: yearEvents } in archiveYears" :key="year"
                class="archive-year"
                :class="{ 'is-active': year === activeYear, 'is-coloured': year === colouredYear }"
                :aria-labelledby="'archivo-' + year">
                <h3 :id="'archivo-' + year" tabindex="-1" class="archive-year-title font-heading text-3xl">{{ year }}</h3>
                <div class="archive-grid">
                    <article v-for="event in yearEvents" :key="event.title + event.date" class="archive-card">
                        <div class="w-full aspect-[16/9] overflow-hidden">
                            <img
                                :src="event.image" alt="" loading="lazy"
                                class="archive-card-image w-full h-full object-cover">
                        </div>
                        <h4 class="archive-card-title font-heading">{{ event.title }}</h4>
                        <p class="archive-card-meta font-sans text-sm text-gray-700">
                            <span>{{ formatEventDateShort(event.date) }}</span> — {{ event.venue }}
                        </p>
                        <NuxtLink
                            v-if="event.slug" :to="'/events/' + event.slug"
                            :aria-label="'Más información sobre ' + event.title"
                            class="archive-card-action">
                            Más información
                        </NuxtLink>
                    </article>
                </div>
            </section>
        </template>

        <p v-else class="text-center text-lg font-sans text-gray-600">
            No hay eventos pasados registrados.
        </p>
    </section>
</template>

<style scoped>
/* A grid item on the homepage: without this a long year row widens the page instead of scrolling. */
#past-events {
    min-width: 0;
}

.archive-years {
    column-gap: var(--fh-space-1);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: thin;
    /* Room for the focus outline, which the scrolling row would otherwise clip. */
    padding: 6px;
    background: #f6f6f6;
}

/* Tighter on the narrowest phones, so the years still fit without scrolling. */
@media (max-width: 24rem) {
    .archive-years {
        column-gap: 0.125rem;
    }
}

/* Short screens (phone landscape, high zoom) keep the whole height for content. */
@media (min-height: 30rem) {
    .archive-years {
        position: sticky;
        top: 0;
        /* Above the images and links that grain.scss lifts to 100, below back-to-top. */
        z-index: 105;
    }

    /* Keeps headings and keyboard-focused links from landing under the sticky row. */
    :global(html:has(.archive-years)) {
        /* Row height, including a scrollbar if the years overflow. */
        scroll-padding-block-start: 4.5rem;
    }
}

.archive-year {
    margin-top: var(--fh-space-3);
}

.archive-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 25rem), 1fr));
    row-gap: clamp(1rem, 0.9rem + 0.4vw, 1.25rem);
    column-gap: var(--fh-space-2);
    margin-top: var(--fh-space-2);
}

.archive-year-link {
    transition: background-color 200ms ease, color 200ms ease;
}

.archive-year-link.is-active {
    background: #181818;
    color: #fff;
    text-decoration: none;
}

.archive-year-title {
    position: relative;
    width: fit-content;
    padding-bottom: 0.25em;
    scroll-margin-block-start: var(--fh-space-2);
}

.archive-year-title::after {
    content: '';
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    border-bottom: 3px solid currentColor;
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 400ms ease;
}

.archive-year.is-active .archive-year-title::after {
    transform: scaleX(1);
}

.archive-card-image {
    filter: grayscale(1);
    transition: filter 500ms ease;
}

.archive-year.is-coloured .archive-card-image {
    filter: grayscale(0);
    transition: filter 1400ms ease-in-out 150ms;
}

.archive-card:focus-within .archive-card-image {
    filter: grayscale(0);
}

@media (hover: hover) {
    .archive-card:hover .archive-card-image {
        filter: grayscale(0);
    }
}

@media (prefers-reduced-motion: reduce) {
    .archive-year-link,
    .archive-year-title::after,
    .archive-card-image,
    .archive-year.is-coloured .archive-card-image {
        transition: none;
    }
}

.archive-card {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.archive-card-title {
    margin-top: var(--fh-space-1);
    font-size: 1rem;
    letter-spacing: -0.025em;
    line-height: 1.4;
    overflow-wrap: anywhere;
}

.archive-card-meta {
    letter-spacing: normal;
    overflow-wrap: anywhere;
}

.archive-card-meta span {
    white-space: nowrap;
}

.archive-card-action {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    min-height: 44px;
    font-size: 0.875rem;
    text-decoration: underline;
    text-underline-offset: 0.25em;
}
</style>
