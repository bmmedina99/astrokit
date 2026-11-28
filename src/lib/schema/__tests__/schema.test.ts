import { describe, expect, it } from 'vitest'
import { configSite } from '@/lib/site.config'
import {
  baseSchemas,
  buildJsonLd,
  composeSchemas,
  exampleIndexSchema,
  examplePageSchema,
  homepageSchema,
  organizationSchema,
  softwareAppSchema,
  websiteSchema,
} from '..'
import { normalizePageUrl, webPageSchema } from '../modules/shared'

describe('organizationSchema', () => {
  it('has "Organization" as @type', () => {
    expect(organizationSchema['@type']).toBe('Organization')
  })

  it('has a canonical @id with the #organization suffix', () => {
    expect(organizationSchema['@id']).toBe(`${configSite.url}/#organization`)
  })

  it('uses the configured site name', () => {
    expect(organizationSchema.name).toBe(configSite.name)
  })

  it('uses the configured site root URL', () => {
    expect(organizationSchema.url).toBe(`${configSite.url}/`)
  })

  it('uses a logo URL that belongs to the site domain', () => {
    const logo = organizationSchema.logo as Record<string, unknown>

    expect((logo.url as string).startsWith(configSite.url)).toBe(true)
  })
})

describe('websiteSchema', () => {
  it('has "WebSite" as @type', () => {
    expect(websiteSchema['@type']).toBe('WebSite')
  })

  it('has a canonical @id with the #website suffix', () => {
    expect(websiteSchema['@id']).toBe(`${configSite.url}/#website`)
  })

  it('has a non-empty description', () => {
    expect(typeof websiteSchema.description).toBe('string')
    expect((websiteSchema.description as string).length).toBeGreaterThan(0)
  })

  it('uses the configured site language', () => {
    expect(websiteSchema.inLanguage).toBe(configSite.lang)
  })

  it('references the organization as publisher', () => {
    const publisher = websiteSchema.publisher as Record<string, unknown>

    expect(publisher['@id']).toBe(`${configSite.url}/#organization`)
  })
})

describe('softwareAppSchema', () => {
  it('has "SoftwareApplication" as @type', () => {
    expect(softwareAppSchema['@type']).toBe('SoftwareApplication')
  })

  it('has a canonical @id with the #app suffix', () => {
    expect(softwareAppSchema['@id']).toBe(`${configSite.url}/#app`)
  })

  it('uses "Web" as operating system', () => {
    expect(softwareAppSchema.operatingSystem).toBe('Web')
  })

  it('is marked as freely accessible', () => {
    expect(softwareAppSchema.isAccessibleForFree).toBe(true)
  })
})

describe('baseSchemas', () => {
  it('exports exactly three base schemas', () => {
    expect(baseSchemas).toHaveLength(3)
  })

  describe('composeSchemas', () => {
    it('returns only base schemas when page schemas are omitted on the home URL', () => {
      expect(
        composeSchemas({
          url: configSite.url,
          title: 'Inicio',
        }),
      ).toEqual(baseSchemas)
    })

    it('appends page schemas and custom breadcrumbs', () => {
      const pageSchema = { '@type': 'WebPage' as const }
      const breadcrumbs = [
        { name: 'Example', url: `${configSite.url}/example` },
      ]

      expect(
        composeSchemas({
          url: `${configSite.url}/example/`,
          title: 'Example',
          schemas: [pageSchema],
          breadcrumbs,
        }),
      ).toEqual([
        ...baseSchemas,
        pageSchema,
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Example',
              item: `${configSite.url}/example/`,
            },
          ],
        },
      ])
    })

    it('omits breadcrumbs when explicitly disabled', () => {
      expect(
        composeSchemas({
          url: `${configSite.url}/example/`,
          title: 'Example',
          breadcrumbs: false,
        }),
      ).toEqual(baseSchemas)
    })
  })

  it('defines a site-based @id for every base schema', () => {
    baseSchemas.forEach((schema) => {
      expect(typeof schema['@id']).toBe('string')
      expect((schema['@id'] as string).startsWith(configSite.url)).toBe(true)
    })
  })
})

describe('page schema builders', () => {
  const exampleUrl = `${configSite.url}/example`

  it('creates a homepage schema linked to the application', () => {
    expect(
      homepageSchema({
        url: configSite.url,
        title: 'Inicio',
        description: configSite.description,
      }),
    ).toEqual([
      {
        '@type': 'WebPage',
        '@id': `${configSite.url}/#webpage`,
        url: configSite.url,
        name: 'Inicio',
        description: configSite.description,
        inLanguage: configSite.lang,
        isPartOf: { '@id': `${configSite.url}/#website` },
        mainEntity: { '@id': `${configSite.url}/#app` },
      },
    ])
  })

  it('creates a collection schema and a course for each example page', () => {
    const schemas = exampleIndexSchema({
      url: exampleUrl,
      title: 'Ejemplos',
      description: 'Páginas de ejemplo',
    })

    expect(schemas).toHaveLength(3)
    expect(schemas[0]).toMatchObject({
      '@type': 'CollectionPage',
      name: 'Ejemplos',
      description: 'Páginas de ejemplo',
    })
    expect(schemas.slice(1).map((schema) => schema.url)).toEqual([
      `${exampleUrl}/contact/`,
      `${exampleUrl}/search/`,
    ])
    expect(
      schemas.slice(1).every((schema) => schema['@type'] === 'Course'),
    ).toBe(true)
  })

  it('creates page, course, and learning resource schemas for an example page', () => {
    const schemas = examplePageSchema({
      url: `${exampleUrl}/contact`,
      title: 'Contacto',
      description: 'Página de contacto',
    })

    expect(schemas).toHaveLength(3)
    expect(schemas.map((schema) => schema['@type'])).toEqual([
      'WebPage',
      'Course',
      'LearningResource',
    ])
    expect(schemas[1]).toMatchObject({
      educationalLevel: 'Beginner',
      isPartOf: { '@id': `${configSite.url}/example/#webpage` },
    })
    expect(schemas[2]).toMatchObject({
      name: 'Contacto',
      isPartOf: { '@id': `${exampleUrl}/contact/#course` },
    })
  })
})

describe('shared page schema helpers', () => {
  it('normalizes root and nested URLs to a single trailing slash', () => {
    expect(normalizePageUrl(configSite.url)).toBe(`${configSite.url}/`)
    expect(normalizePageUrl(`${configSite.url}/example/contact///`)).toBe(
      `${configSite.url}/example/contact/`,
    )
  })

  it('omits empty descriptions and supports collection page types', () => {
    expect(
      webPageSchema({
        url: `${configSite.url}/example`,
        title: 'Ejemplos',
        description: '',
        type: 'CollectionPage',
      }),
    ).toMatchObject({
      '@type': 'CollectionPage',
      name: 'Ejemplos',
      inLanguage: configSite.lang,
      isPartOf: { '@id': `${configSite.url}/#website` },
    })
    expect(
      webPageSchema({
        url: `${configSite.url}/example/contact`,
        title: 'Contacto',
      }),
    ).not.toHaveProperty('description')
  })
})

describe('JSON-LD builder', () => {
  it('wraps the base and generated breadcrumb schemas in a graph', () => {
    const jsonLd = buildJsonLd({
      url: `${configSite.url}/example/contact`,
      title: 'Contacto',
    }) as { '@context': string; '@graph': Array<Record<string, unknown>> }

    expect(jsonLd['@context']).toBe('https://schema.org')
    expect(jsonLd['@graph']).toHaveLength(baseSchemas.length + 1)
    expect(jsonLd['@graph'].at(-1)).toMatchObject({
      '@type': 'BreadcrumbList',
    })
  })
})
