<script setup lang="ts">
type Status = 'idle' | 'sending' | 'success' | 'error'

const email = ref('')
const website = ref('')
const status = ref<Status>('idle')
const message = ref('')

async function submit() {
    if (status.value === 'sending') return
    const value = email.value.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        status.value = 'error'
        message.value = 'Introduce un correo electrónico válido.'
        return
    }

    status.value = 'sending'
    message.value = ''
    try {
        const response = await fetch('/api/subscribe.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: value, website: website.value }),
        })
        const result = await response.json().catch(() => null)
        if (response.ok && result?.ok) {
            status.value = 'success'
            message.value = '¡Listo! Ya estás en la lista.'
            email.value = ''
            return
        }
        status.value = 'error'
        message.value =
            result?.code === 'invalid_email'
                ? 'Introduce un correo electrónico válido.'
                : 'No hemos podido suscribirte. Inténtalo de nuevo más tarde.'
    } catch {
        status.value = 'error'
        message.value = 'No hemos podido suscribirte. Inténtalo de nuevo más tarde.'
    }
}
</script>

<template>
    <section id="newsletter" class="newsletter-section">
        <div
            class="border border-text newsletter-panel"
        >
            <div class="newsletter-grid">
                <div class="text-left">
                    <h2 class="font-heading text-3xl mb-4">
                        Suscríbete a nuestra newsletter.
                    </h2>
                    <p class="text-lg text-gray-700 max-w-md">
                        Únete a nuestra lista de correo para enterarte
                        primero de los próximos conciertos, novedades y
                        noticias de Foggy Hex.
                    </p>
                </div>

                <div class="w-full">
                    <form
                        class="newsletter-form"
                        novalidate
                        @submit.prevent="submit"
                    >
                        <label for="newsletter-email" class="sr-only">Tu correo electrónico</label>
                        <input
                            id="newsletter-email"
                            v-model="email"
                            type="email"
                            name="email"
                            autocomplete="email"
                            placeholder="Tu correo electrónico"
                            required
                            :disabled="status === 'sending'"
                            class="min-w-0 flex-auto px-4 py-3 border border-gray-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                        >
                        <input
                            v-model="website"
                            type="text"
                            name="website"
                            tabindex="-1"
                            autocomplete="off"
                            aria-hidden="true"
                            class="newsletter-trap"
                        >
                        <button
                            type="submit"
                            :disabled="status === 'sending'"
                            class="bg-black text-white px-6 py-3 font-medium hover:bg-gray-800 transition disabled:opacity-60"
                        >
                            {{ status === 'sending' ? 'Enviando…' : 'Suscribirse' }}
                        </button>
                        <p
                            v-if="message"
                            role="status"
                            class="newsletter-message"
                            :class="status === 'error' ? 'text-red-700' : 'text-gray-700'"
                        >
                            {{ message }}
                        </p>
                    </form>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped>
.newsletter-panel {
    padding: var(--fh-space-3);
}

.newsletter-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 23rem), 1fr));
    gap: var(--fh-space-2);
    align-items: center;
}

.newsletter-form {
    display: flex;
    flex-wrap: wrap;
    gap: var(--fh-space-1);
}

.newsletter-trap {
    position: absolute;
    left: -9999px;
    width: 1px;
    height: 1px;
    opacity: 0;
}

.newsletter-message {
    flex-basis: 100%;
}
</style>
