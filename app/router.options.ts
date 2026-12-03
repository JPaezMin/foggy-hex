import type { RouterConfig } from '@nuxt/schema'

// Smooth scrolling for router links to a section, such as "Eventos Pasados" in the main menu.
export default <RouterConfig>{
    get scrollBehaviorType() {
        const reducedMotion = import.meta.client
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        return reducedMotion ? 'auto' : 'smooth'
    },
}
