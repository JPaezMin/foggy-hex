export default defineNuxtPlugin(() => {
    function grained(ele, opt) {
        const doc = document
        let element = null
        let elementId = null

        if (typeof ele === 'string') {
            element = doc.getElementById(ele.replace('#', ''))
        }

        if (!element) {
            console.error('Grained: cannot find the element with id ' + ele)
            return
        } else {
            elementId = element.id
        }

        const prefixes = ['', '-moz-', '-o-animation-', '-webkit-', '-ms-']

        const options = {
            animate: true,
            patternWidth: 100,
            patternHeight: 100,
            grainOpacity: 0.1,
            grainDensity: 1,
            grainWidth: 1,
            grainHeight: 1,
            grainChaos: 0.5,
            grainSpeed: 20,
            touchGrainOpacity: 0.05,
            ...opt,
        }

        // Phones and tablets get a finer, fainter, still grain.
        const desktopPointer = '(hover: hover) and (pointer: fine)'
        const isTouch = !window.matchMedia(desktopPointer).matches
        const scale = isTouch ? Math.min(Math.round(window.devicePixelRatio) || 1, 3) : 1
        const opacity = isTouch ? options.touchGrainOpacity : options.grainOpacity

        const generateNoise = () => {
            const canvas = doc.createElement('canvas')
            const ctx = canvas.getContext('2d')
            canvas.width = options.patternWidth * scale
            canvas.height = options.patternHeight * scale

            for (
                let w = 0;
                w < canvas.width;
                w += options.grainDensity
            ) {
                for (
                    let h = 0;
                    h < canvas.height;
                    h += options.grainDensity
                ) {
                    const rgb = (Math.random() * 256) | 0
                    ctx.fillStyle = `rgba(${rgb},${rgb},${rgb},${opacity})`
                    ctx.fillRect(w, h, options.grainWidth, options.grainHeight)
                }
            }
            return canvas.toDataURL('image/png')
        }

        const noise = generateNoise()
        let animation = ''
        const keyFrames = [
            '0%:-10%,10%',
            '10%:-25%,0%',
            '20%:-30%,10%',
            '30%:-30%,30%',
            '40%:-20%,20%',
            '50%:-15%,10%',
            '60%:-20%,20%',
            '70%:-5%,20%',
            '80%:-25%,5%',
            '90%:-30%,25%',
            '100%:-10%,10%',
        ]

        prefixes.forEach((pre) => {
            animation += `@${pre}keyframes grained{`
            keyFrames.forEach((frame) => {
                const [percent, values] = frame.split(':')
                animation += `${percent}{${pre}transform:translate(${values});}`
            })
            animation += '}'
        })

        let style = doc.getElementById('grained-animation')
        if (style) style.remove()

        style = doc.createElement('style')
        style.type = 'text/css'
        style.id = 'grained-animation'
        style.innerHTML = animation
        doc.body.appendChild(style)

        let styleAdded = doc.getElementById(`grained-animation-${elementId}`)
        if (styleAdded) styleAdded.remove()

        style = doc.createElement('style')
        style.type = 'text/css'
        style.id = `grained-animation-${elementId}`
        doc.body.appendChild(style)

        const selectorElement = `#${elementId}::before`

        // A screen-sized layer: covering the whole page made it huge on long mobile pages.
        // The tile is drawn at device resolution and sized back to CSS pixels.
        style.sheet.insertRule(
            `${selectorElement}{content:"";position:fixed;inset:0;background-image:url(${noise});background-size:${options.patternWidth}px ${options.patternHeight}px;}`
        )

        if (!options.animate) return

        // The layer is oversized only while it moves, so the edges never show.
        let rule = 'height:300%;width:300%;left:-100%;top:-100%;'
        prefixes.forEach((pre) => {
            rule += `${pre}animation-name:grained;`
            rule += `${pre}animation-iteration-count:infinite;`
            rule += `${pre}animation-duration:${options.grainChaos}s;`
            rule += `${pre}animation-timing-function:steps(${options.grainSpeed},end);`
        })
        style.sheet.insertRule(
            `@media ${desktopPointer} and (prefers-reduced-motion: no-preference){${selectorElement}{${rule}}}`,
            style.sheet.cssRules.length
        )
    }

    return {
        provide: {
            grained,
        },
    }
})
