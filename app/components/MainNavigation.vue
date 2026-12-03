<template>
    <nav aria-label="Navegación principal">
        <ul class="site-nav">
            <li v-for="item in navItems" :key="item.name">
                <NuxtLink v-if="!item.external" :to="item.to" class="site-nav-link" @click="revisitSection($event, item.to)">
                    {{ item.name }}
                </NuxtLink>
                <a v-else :href="item.href" target="_blank" rel="noopener noreferrer" class="site-nav-link">
                    {{ item.name }}
                </a>
            </li>
        </ul>
    </nav>
</template>

<script setup>
const route = useRoute()

const navItems = [
    { name: 'Nosotros', to: '/about' },
    { name: 'Eventos Pasados', to: '/#past-events' },
    { name: 'Espacios', to: '/spaces' },
    {
        name: 'Kiosk Radio',
        href: 'https://kioskradio.com/label/foggy-hex',
        external: true,
    },
    { name: "Foggy Hex DJ's", to: '/es/taki-onqoy' },
    // { name: 'Agenda Local', to: '/agenda' },
]

// The router ignores a link to the address it is already on, so scroll to the section again here.
function revisitSection(event, to) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (!to.includes('#') || route.fullPath !== to) return

    document.getElementById(to.split('#')[1])?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
}
</script>

<style scoped>
.site-nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    column-gap: var(--fh-space-1);
}

.site-nav-link {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    padding-inline: 0.125rem;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.4em;
}

@media (min-width: 75rem) {
    .site-nav {
        justify-content: flex-start;
    }
}

/* The row shares the header with the centred logo: these sizes are the room it has on one line. */
@media (min-width: 80rem) {
    .site-nav-link {
        padding-inline: 0;
        font-size: 1.125rem;
    }
}

@media (min-width: 96rem) {
    .site-nav-link {
        font-size: 1.25rem;
    }
}
</style>
