import { TASK_LIST_ID, TaskListType } from '../../models/appModel'
import { LocalTask } from '../../sync/changes'
import { descriptionSnippet, normalize, search, searchWords } from '../search'
import { highlightRanges } from '../Highlight'

const task = (id: string, name: string, description = '', list: TaskListType = TASK_LIST_ID.INBOX, orderKey = 'a0'): LocalTask => ({
    id, serverId: null, name, description, dueDate: null, closed: list === TASK_LIST_ID.CLOSED, closingDate: null, list, orderKey,
    scheduleOrderKey: null
})

const found = (tasks: LocalTask[], query: string) => search(tasks, query).map(({ list, tasks }) => [list, tasks.map(it => it.id)])

describe('search', () => {
    it('finds nothing for an empty query', () => {
        expect(search([task('1', 'Buy milk')], '  ')).toEqual([])
    })

    it('ignores the case and does not tell "ё" from "е"', () => {
        const tasks = [task('1', 'Купить ЁЛКУ'), task('2', 'Елка на даче'), task('3', 'Купить хлеб')]
        expect(found(tasks, 'ёлк')).toEqual([[TASK_LIST_ID.INBOX, ['1', '2']]])
    })

    it('needs all the words, in any order, in the name or in the note', () => {
        const tasks = [task('1', 'Renew passport', 'Book an appointment'), task('2', 'Renew car insurance'), task('3', 'Book a table')]
        expect(found(tasks, 'book renew')).toEqual([[TASK_LIST_ID.INBOX, ['1']]])
    })

    it('groups the tasks by list: open, later, closed, each in its order', () => {
        const tasks = [
            task('closed', 'Call mom', '', TASK_LIST_ID.CLOSED),
            task('later-2', 'Call the bank', '', TASK_LIST_ID.LATER, 'a2'),
            task('later-1', 'Call the dentist', '', TASK_LIST_ID.LATER, 'a1'),
            task('inbox', 'Call the plumber')
        ]
        expect(found(tasks, 'call')).toEqual([
            [TASK_LIST_ID.INBOX, ['inbox']],
            [TASK_LIST_ID.LATER, ['later-1', 'later-2']],
            [TASK_LIST_ID.CLOSED, ['closed']]
        ])
    })
})

describe('searchWords', () => {
    it('splits the query into distinct normalized words', () => {
        expect(searchWords('  Ёж  ЕЖ\tкот ')).toEqual(['еж', 'кот'])
    })
})

describe('descriptionSnippet', () => {
    it('is none when the name has all the words', () => {
        expect(descriptionSnippet('Renew passport', 'Book an appointment', ['passport'])).toBeNull()
    })

    it('is the whole note in one line when the word is near its start', () => {
        expect(descriptionSnippet('Renew passport', 'Book an\nappointment', ['appointment'])).toBe('Book an appointment')
    })

    it('starts at a word shortly before the first word found', () => {
        const description = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, the keyword is here'
        expect(descriptionSnippet('Task', description, ['keyword'])).toBe('…adipiscing elit, the keyword is here')
    })
})

describe('highlightRanges', () => {
    it('finds every occurrence of every word, merging the overlapping ones', () => {
        expect(highlightRanges('Ёлка и елки', ['ел', 'лк'])).toEqual([[0, 3], [7, 10]])
    })
})

describe('normalize', () => {
    it('keeps each character in its place, even the one longer in lower case', () => {
        expect(normalize('İstanbul Ёж')).toBe('İstanbul еж')
    })
})
