/**
 * Заповнення бази демонстраційними даними: npm run seed
 * Увага: скрипт очищає всі колекції системи.
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AppModule } from '../app.module';
import { Role } from '../common/roles.enum';
import { addDays, DAY_MS } from '../common/utils/date.util';
import { Driver, DriverStatus } from '../drivers/driver.schema';
import { Expense, ExpenseCategory } from '../expenses/expense.schema';
import { LicenseCategoryHandler } from '../trips/validation/assignment-handlers';
import { MaintenanceKind, MaintenanceRecord, MaintenanceStatus } from '../maintenance/maintenance-record.schema';
import { Notification } from '../notifications/notification.schema';
import { ExpiryScannerService } from '../notifications/expiry-scanner.service';
import { Settings } from '../settings/settings.schema';
import { Trip, TripStatus } from '../trips/trip.schema';
import { hashPassword } from '../users/password.util';
import { User } from '../users/user.schema';
import { VehicleFactory } from '../vehicles/factory/vehicle.factory';
import { FuelType, MaintenancePolicyType, VehicleStatus, VehicleType } from '../vehicles/vehicle.enums';
import { Vehicle } from '../vehicles/vehicle.schema';

/** Детермінований генератор випадкових чисел — дані однакові при кожному запуску. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261207);
const between = (min: number, max: number) => Math.round(min + rnd() * (max - min));
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
const shuffle = <T>(arr: T[]): T[] => arr.map((v) => [rnd(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const money = (n: number) => Math.round(n * 100) / 100;
const at = (day: Date, hours: number, minutes = 0) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);

const HISTORY_DAYS = 120;
const FUEL_PRICE: Record<FuelType, number> = {
  [FuelType.Petrol]: 58.5,
  [FuelType.Diesel]: 55.9,
  [FuelType.Lpg]: 31.4,
  [FuelType.Electric]: 9.5,
  [FuelType.Hybrid]: 58.5,
};

const ROUTES: Record<VehicleType, [string, string, number, number][]> = {
  [VehicleType.Car]: [
    ['Львів, вул. Городоцька 172', 'Львів, Податкова служба', 12, 30],
    ['Львів, офіс', 'Стрий, філія', 140, 170],
    ['Львів, офіс', 'Тернопіль, клієнт ТОВ «Галтех»', 250, 290],
    ['Львів, офіс', 'Івано-Франківськ, філія', 270, 300],
    ['Львів, офіс', 'Аеропорт «Львів»', 18, 30],
    ['Львів, офіс', 'Рівне, переговори', 420, 450],
  ],
  [VehicleType.Van]: [
    ['Львів, склад', 'Львів, магазини мережі', 60, 110],
    ['Львів, склад', 'Дрогобич, торгова точка', 160, 190],
    ['Львів, склад', 'Луцьк, клієнт', 300, 340],
    ['Львів, склад', 'Червоноград, торгова точка', 140, 170],
    ['Львів, склад', 'Мостиська, митний термінал', 140, 160],
  ],
  [VehicleType.Truck]: [
    ['Львів, склад', 'Київ, розподільчий центр', 1080, 1140],
    ['Львів, склад', 'Ужгород, склад партнера', 520, 560],
    ['Львів, склад', 'Рава-Руська, митний термінал', 140, 160],
    ['Львів, склад', 'Хмельницький, склад', 480, 520],
    ['Львів, склад', 'Броди, завод', 180, 200],
  ],
  [VehicleType.Bus]: [
    ['Львів, офіс', 'Львів, виробничий майданчик', 40, 60],
    ['Львів, офіс', 'Яремче, корпоративний виїзд', 360, 400],
    ['Львів, офіс', 'Жовква, підприємство', 70, 90],
  ],
};

const PURPOSES: Record<VehicleType, string[]> = {
  [VehicleType.Car]: ['Службове відрядження', 'Зустріч з клієнтом', 'Доставка документів', 'Перевірка філії'],
  [VehicleType.Van]: ['Доставка товару клієнтам', 'Постачання торгових точок', 'Забір товару в постачальника'],
  [VehicleType.Truck]: ['Перевезення вантажу', 'Забір вантажу з митниці', 'Постачання сировини'],
  [VehicleType.Bus]: ['Перевезення працівників', 'Корпоративний захід'],
};

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const model = <T>(name: string) => app.get<Model<T>>(getModelToken(name));
  const users = model<User>(User.name);
  const vehicles = model<Vehicle>(Vehicle.name);
  const drivers = model<Driver>(Driver.name);
  const trips = model<Trip>(Trip.name);
  const maintenance = model<MaintenanceRecord>(MaintenanceRecord.name);
  const expenses = model<Expense>(Expense.name);
  const notifications = model<Notification>(Notification.name);
  const settings = model<Settings>(Settings.name);
  const factory = app.get(VehicleFactory);

  console.log('Очищення колекцій…');
  const all = [users, vehicles, drivers, trips, maintenance, expenses, notifications, settings] as Model<unknown>[];
  await Promise.all(all.map((m) => m.deleteMany({})));

  const now = new Date();
  const today = at(now, 0);
  const start = addDays(today, -HISTORY_DAYS);

  // ---------- Водії ----------
  const driverData: Partial<Driver>[] = [
    { fullName: 'Гриценко Андрій Петрович', licenseCategories: ['B', 'C', 'CE'], experienceYears: 14 },
    { fullName: 'Мельник Оксана Василівна', licenseCategories: ['B'], experienceYears: 7 },
    { fullName: 'Бондар Віталій Іванович', licenseCategories: ['B', 'C', 'D'], experienceYears: 21 },
    { fullName: 'Ткачук Роман Миколайович', licenseCategories: ['B', 'C'], experienceYears: 9 },
    { fullName: 'Савчук Ірина Олегівна', licenseCategories: ['B', 'C1'], experienceYears: 5 },
    { fullName: 'Кравець Тарас Богданович', licenseCategories: ['B', 'D'], experienceYears: 17 },
    { fullName: 'Лисенко Олег Степанович', licenseCategories: ['B', 'C', 'CE'], experienceYears: 12 },
    { fullName: 'Шевчук Дмитро Андрійович', licenseCategories: ['B'], experienceYears: 3 },
  ];
  const createdDrivers = await drivers.insertMany(
    driverData.map((d, i) => ({
      ...d,
      phone: `+38067${String(4120000 + i * 13579).padStart(7, '0')}`,
      email: `driver${i + 1}@fleet.ua`,
      birthDate: new Date(1975 + i * 3, i, 10 + i),
      licenseNumber: `BXI${String(482100 + i * 731).padStart(6, '0')}`,
      licenseIssuedAt: new Date(now.getFullYear() - (d.experienceYears ?? 1), (i * 2) % 12, 5),
      licenseExpiry: addDays(today, 400 + i * 170),
      medicalCheckDate: addDays(today, -200 + i * 15),
      medicalCheckExpiry: addDays(today, 165 + i * 15),
      status: DriverStatus.Active,
    })),
  );
  // Ситуації для демонстрації сповіщень і ланцюжка перевірок
  await drivers.updateOne({ _id: createdDrivers[7]._id }, { licenseExpiry: addDays(today, 18) }); // посвідчення спливає
  await drivers.updateOne({ _id: createdDrivers[3]._id }, { medicalCheckExpiry: addDays(today, -4) }); // медогляд прострочено
  await drivers.updateOne({ _id: createdDrivers[6]._id }, { status: DriverStatus.OnLeave });
  await drivers.updateOne({ _id: createdDrivers[4]._id }, { medicalCheckExpiry: addDays(today, 9) });

  // ---------- Користувачі ----------
  await users.insertMany([
    { email: 'admin@fleet.ua', fullName: 'Адміністратор системи', role: Role.Admin, passwordHash: hashPassword('admin123') },
    { email: 'manager@fleet.ua', fullName: 'Іваненко Марія Сергіївна', role: Role.Manager, passwordHash: hashPassword('manager123') },
    {
      email: 'driver@fleet.ua',
      fullName: createdDrivers[0].fullName,
      role: Role.Driver,
      driver: createdDrivers[0]._id,
      passwordHash: hashPassword('driver123'),
    },
  ]);

  // ---------- Автомобілі (через VehicleFactory — Factory Method) ----------
  const fleet: { type: VehicleType; brand: string; model: string; year: number; vin: string; plate: string; mileage: number; fuel?: FuelType; color: string; policy?: MaintenancePolicyType }[] = [
    { type: VehicleType.Car, brand: 'Toyota', model: 'Camry', year: 2021, vin: 'JTNB11HK5M3012345', plate: 'BC1234AA', mileage: 58200, color: 'Сірий' },
    { type: VehicleType.Car, brand: 'Skoda', model: 'Octavia', year: 2020, vin: 'TMBJJ7NE4L0234567', plate: 'BC2345AB', mileage: 81400, color: 'Білий' },
    { type: VehicleType.Car, brand: 'Renault', model: 'Megane', year: 2019, vin: 'VF1RFB00X61345678', plate: 'BC3456AC', mileage: 112300, fuel: FuelType.Diesel, color: 'Синій' },
    { type: VehicleType.Van, brand: 'Volkswagen', model: 'Transporter T6', year: 2019, vin: 'WV1ZZZ7HZKH456789', plate: 'BC4567AE', mileage: 143800, color: 'Білий' },
    { type: VehicleType.Van, brand: 'Mercedes-Benz', model: 'Sprinter 316', year: 2020, vin: 'WDB9066331S567890', plate: 'BC5678AH', mileage: 121500, color: 'Білий' },
    { type: VehicleType.Van, brand: 'Ford', model: 'Transit', year: 2018, vin: 'WF0XXXTTGXJY67890', plate: 'BC6789AI', mileage: 176900, color: 'Сірий' },
    { type: VehicleType.Truck, brand: 'MAN', model: 'TGS 18.440', year: 2017, vin: 'WMA06XZZ0HP078901', plate: 'BC7890AK', mileage: 512300, color: 'Червоний' },
    { type: VehicleType.Truck, brand: 'DAF', model: 'XF 480', year: 2019, vin: 'XLRTEH4300G189012', plate: 'BC8901AM', mileage: 398700, color: 'Білий' },
    { type: VehicleType.Bus, brand: 'Ataman', model: 'A092H6', year: 2018, vin: 'Y6LA092H6J0290123', plate: 'BC9012AO', mileage: 236400, color: 'Жовтий' },
    { type: VehicleType.Car, brand: 'Daewoo', model: 'Lanos', year: 2008, vin: 'SUPTF69YD8W301234', plate: 'BC0123AP', mileage: 287000, fuel: FuelType.Lpg, color: 'Зелений', policy: MaintenancePolicyType.Time },
  ];

  /** Пробіг на початку історії: від нього додаємо поїздки, у кінці отримаємо поточний. */
  const state = fleet.map((f) => ({ mileage: f.mileage - between(4000, 9000) }));
  const createdVehicles = await vehicles.insertMany(
    fleet.map((f, i) =>
      factory.create(f.type, {
        brand: f.brand,
        model: f.model,
        year: f.year,
        vin: f.vin,
        plateNumber: f.plate,
        mileage: state[i].mileage,
        fuelType: f.fuel,
        maintenancePolicy: f.policy,
        lastMaintenanceDate: addDays(start, -between(20, 120)),
        lastMaintenanceMileage: state[i].mileage - between(2000, 8000),
        insuranceExpiry: addDays(today, between(60, 330)),
        inspectionExpiry: addDays(today, between(90, 360)),
        color: f.color,
      }),
    ),
  );
  const V = createdVehicles.map((v, i) => ({ doc: v, ...fleet[i], ...state[i] }));
  const D = createdDrivers;
  const activeVehicles = V.filter((v) => v.plate !== 'BC0123AP');
  const workingDrivers = D.filter((_, i) => i !== 6 && i !== 3);

  // ---------- Історія поїздок, витрат на пальне ----------
  const tripDocs: Partial<Trip>[] = [];
  const expenseDocs: Partial<Expense>[] = [];
  for (let day = new Date(start); day < today; day = addDays(day, 1)) {
    const weekday = day.getDay();
    if (weekday === 0 || (weekday === 6 && rnd() < 0.7)) continue;
    const busyDrivers = new Set<string>();
    const count = between(3, 7);
    for (const v of shuffle([...activeVehicles]).slice(0, count)) {
      const driver = shuffle([...workingDrivers]).find(
        (d) => !busyDrivers.has(String(d._id)) && LicenseCategoryHandler.satisfies(d.licenseCategories ?? [], v.doc.requiredLicenseCategory),
      );
      if (!driver) continue;
      busyDrivers.add(String(driver._id));
      const [from, to, minKm, maxKm] = pick(ROUTES[v.type]);
      const distance = between(minKm, maxKm);
      const departureAt = at(day, between(7, 10), pick([0, 15, 30, 45]));
      const hours = Math.max(1, Math.round(distance / between(45, 65)) + between(0, 2));
      const returnedAt = new Date(departureAt.getTime() + hours * 3_600_000);
      const startMileage = v.mileage;
      v.mileage += distance;
      const tripId = new Types.ObjectId();
      tripDocs.push({
        _id: tripId,
        vehicle: v.doc._id,
        driver: driver._id,
        departureAt,
        plannedReturnAt: returnedAt,
        returnedAt,
        routeFrom: from,
        routeTo: to,
        purpose: pick(PURPOSES[v.type]),
        status: TripStatus.Completed,
        startMileage,
        endMileage: v.mileage,
        distance,
      } as Partial<Trip>);
      if (rnd() < 0.65 || distance > 300) {
        const liters = Math.round(((distance * v.doc.fuelConsumption) / 100) * (0.9 + rnd() * 0.25) * 10) / 10;
        expenseDocs.push({
          vehicle: v.doc._id,
          category: ExpenseCategory.Fuel,
          amount: money(liters * FUEL_PRICE[v.doc.fuelType]),
          date: returnedAt,
          liters,
          odometer: v.mileage,
          driver: driver._id,
          trip: tripId,
          description: `АЗС WOG / OKKO, ${liters} л`,
        } as Partial<Expense>);
      }
    }
  }
  // Декілька скасованих поїздок
  for (let i = 0; i < 3; i++) {
    const v = pick(activeVehicles);
    const day = addDays(today, -between(5, 60));
    tripDocs.push({
      vehicle: v.doc._id,
      driver: pick(workingDrivers)._id,
      departureAt: at(day, 9),
      plannedReturnAt: at(day, 15),
      routeFrom: ROUTES[v.type][0][0],
      routeTo: ROUTES[v.type][0][1],
      purpose: pick(PURPOSES[v.type]),
      status: TripStatus.Cancelled,
      distance: 0,
      notes: 'Скасовано на прохання замовника',
    } as Partial<Trip>);
  }

  // ---------- ТО та ремонти ----------
  const maintenanceDocs: Partial<MaintenanceRecord>[] = [];
  const serviceTitles = ['ТО-1: заміна оливи та фільтрів', 'ТО-2: оливи, фільтри, гальмівна система', 'Сезонне ТО, заміна шин'];
  for (const v of activeVehicles) {
    const visits = between(1, 2);
    for (let k = 0; k < visits; k++) {
      const date = at(addDays(start, between(10, HISTORY_DAYS - 10)), 10);
      const isRepair = rnd() < 0.35;
      const cost = isRepair ? between(2500, 18000) : v.type === VehicleType.Truck ? between(9000, 22000) : between(3200, 9500);
      const id = new Types.ObjectId();
      const mileageAtService = v.mileage - between(500, 3000);
      maintenanceDocs.push({
        _id: id,
        vehicle: v.doc._id,
        kind: isRepair ? MaintenanceKind.Repair : MaintenanceKind.Service,
        title: isRepair ? pick(['Заміна гальмівних колодок', 'Ремонт підвіски', 'Заміна акумулятора', 'Ремонт генератора']) : pick(serviceTitles),
        scheduledDate: date,
        startedAt: date,
        completedAt: new Date(date.getTime() + between(3, 30) * 3_600_000),
        status: MaintenanceStatus.Completed,
        mileageAtService,
        cost,
        serviceProvider: pick(['СТО «Захід-Авто»', 'Автоцентр «Галичина»', 'Офіційний дилер', 'СТО «Мотор Сервіс»']),
      } as Partial<MaintenanceRecord>);
      expenseDocs.push({
        vehicle: v.doc._id,
        category: isRepair ? ExpenseCategory.Repair : ExpenseCategory.Maintenance,
        amount: cost,
        date,
        description: maintenanceDocs[maintenanceDocs.length - 1].title,
        maintenanceRecord: id,
      } as Partial<Expense>);
    }
  }

  // ---------- Страхування та інші витрати ----------
  for (const v of activeVehicles) {
    expenseDocs.push({
      vehicle: v.doc._id,
      category: ExpenseCategory.Insurance,
      amount: v.type === VehicleType.Truck ? between(14000, 21000) : v.type === VehicleType.Bus ? between(11000, 15000) : between(3800, 9000),
      date: at(addDays(start, between(0, HISTORY_DAYS - 1)), 12),
      description: rnd() < 0.5 ? 'Поліс ОСЦПВ (автоцивілка)' : 'Поліс КАСКО, черговий платіж',
    } as Partial<Expense>);
    for (let k = 0; k < between(1, 4); k++) {
      expenseDocs.push({
        vehicle: v.doc._id,
        category: ExpenseCategory.Other,
        amount: between(150, 1600),
        date: at(addDays(start, between(0, HISTORY_DAYS - 1)), 14),
        description: pick(['Мийка', 'Платна стоянка', 'Омивач і дрібні витратні матеріали', 'Штраф за паркування', 'Хімчистка салону']),
      } as Partial<Expense>);
    }
  }

  // ---------- Поточний стан автопарку ----------
  const byPlate = (plate: string) => V.find((v) => v.plate === plate)!;
  const lastMaintenanceUpdates: Promise<unknown>[] = [];
  for (const v of V) {
    const lastService = maintenanceDocs
      .filter((m) => String(m.vehicle) === String(v.doc._id) && m.kind === MaintenanceKind.Service)
      .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime())[0];
    const update: Partial<Vehicle> = { mileage: v.mileage };
    if (lastService) {
      update.lastMaintenanceDate = lastService.completedAt;
      update.lastMaintenanceMileage = lastService.mileageAtService;
    }
    lastMaintenanceUpdates.push(vehicles.updateOne({ _id: v.doc._id }, update));
  }
  await Promise.all(lastMaintenanceUpdates);

  // ТО прострочене за пробігом (MAN) і наближається (Transporter, Camry)
  const man = byPlate('BC7890AK');
  await vehicles.updateOne({ _id: man.doc._id }, { lastMaintenanceMileage: man.mileage - 30800, lastMaintenanceDate: addDays(today, -150) });
  const t6 = byPlate('BC4567AE');
  await vehicles.updateOne({ _id: t6.doc._id }, { lastMaintenanceMileage: t6.mileage - 19400 });
  const camry = byPlate('BC1234AA');
  await vehicles.updateOne({ _id: camry.doc._id }, { lastMaintenanceDate: addDays(today, -356), lastMaintenanceMileage: camry.mileage - 9000 });

  // Документи авто, що спливають
  await vehicles.updateOne({ _id: byPlate('BC6789AI').doc._id }, { insuranceExpiry: addDays(today, 11) });
  await vehicles.updateOne({ _id: byPlate('BC8901AM').doc._id }, { inspectionExpiry: addDays(today, 24) });

  // Списаний автомобіль
  await vehicles.updateOne({ _id: byPlate('BC0123AP').doc._id }, { status: VehicleStatus.Decommissioned, notes: 'Списано через знос кузова' });

  // Sprinter зараз на обслуговуванні
  const sprinter = byPlate('BC5678AH');
  await vehicles.updateOne({ _id: sprinter.doc._id }, { status: VehicleStatus.Maintenance });
  maintenanceDocs.push({
    vehicle: sprinter.doc._id,
    kind: MaintenanceKind.Repair,
    title: 'Діагностика та ремонт паливної системи',
    description: 'Нерівна робота двигуна на холостому ходу',
    scheduledDate: addDays(today, -1),
    startedAt: addDays(today, -1),
    status: MaintenanceStatus.InProgress,
    cost: 0,
    serviceProvider: 'Офіційний дилер',
  } as Partial<MaintenanceRecord>);

  // Заплановані ТО
  maintenanceDocs.push(
    {
      vehicle: man.doc._id,
      kind: MaintenanceKind.Service,
      title: 'Планове ТО (за пробігом)',
      description: 'Перевищено інтервал ТО за пробігом',
      scheduledDate: addDays(today, 2),
      status: MaintenanceStatus.Planned,
      cost: 0,
    } as Partial<MaintenanceRecord>,
    {
      vehicle: byPlate('BC8901AM').doc._id,
      kind: MaintenanceKind.Inspection,
      title: 'Обов’язковий технічний контроль',
      scheduledDate: addDays(today, 14),
      status: MaintenanceStatus.Planned,
      cost: 0,
      serviceProvider: 'Пункт ОТК «Львів-Техконтроль»',
    } as Partial<MaintenanceRecord>,
  );

  // Поїздка, що триває зараз (Camry, Мельник О.)
  await vehicles.updateOne({ _id: camry.doc._id }, { status: VehicleStatus.InUse });
  tripDocs.push({
    vehicle: camry.doc._id,
    driver: D[1]._id,
    departureAt: new Date(now.getTime() - 2 * 3_600_000),
    plannedReturnAt: new Date(now.getTime() + 4 * 3_600_000),
    routeFrom: 'Львів, офіс',
    routeTo: 'Тернопіль, клієнт ТОВ «Галтех»',
    purpose: 'Зустріч з клієнтом',
    status: TripStatus.InProgress,
    startMileage: camry.mileage,
    distance: 0,
  } as Partial<Trip>);

  // Заплановані поїздки на найближчі дні
  const planned: [number, VehicleType, number, number][] = [
    [0, VehicleType.Truck, 1, 6], // Гриценко (driver@fleet.ua), DAF
    [2, VehicleType.Bus, 1, 7], // Бондар, автобус
    [0, VehicleType.Van, 3, 8], // Гриценко, Transporter
    [4, VehicleType.Van, 2, 9], // Савчук, Transit
  ];
  const plannedVehicles: Record<VehicleType, string[]> = {
    [VehicleType.Truck]: ['BC8901AM'],
    [VehicleType.Bus]: ['BC9012AO'],
    [VehicleType.Van]: ['BC4567AE', 'BC6789AI'],
    [VehicleType.Car]: [],
  };
  for (const [driverIdx, type, inDays, hour] of planned) {
    const v = byPlate(plannedVehicles[type].shift()!);
    const [from, to, minKm] = ROUTES[type][0];
    const day = addDays(today, inDays);
    tripDocs.push({
      vehicle: v.doc._id,
      driver: D[driverIdx]._id,
      departureAt: at(day, hour),
      plannedReturnAt: at(day, hour + Math.max(3, Math.round(minKm / 60))),
      routeFrom: from,
      routeTo: to,
      purpose: pick(PURPOSES[type]),
      status: TripStatus.Planned,
      startMileage: v.mileage,
      distance: 0,
    } as Partial<Trip>);
  }

  await trips.insertMany(tripDocs);
  await maintenance.insertMany(maintenanceDocs);
  await expenses.insertMany(expenseDocs);

  // Сповіщення формує сканер строків через події (Observer)
  const scan = await app.get(ExpiryScannerService).scan();
  await new Promise((r) => setTimeout(r, 1500));

  const totalCost = expenseDocs.reduce((s, e) => s + (e.amount ?? 0), 0);
  console.log(`Готово:
  користувачів: 3 (admin@fleet.ua / admin123, manager@fleet.ua / manager123, driver@fleet.ua / driver123)
  автомобілів: ${createdVehicles.length}, водіїв: ${createdDrivers.length}
  поїздок: ${tripDocs.length}, записів ТО: ${maintenanceDocs.length}
  витрат: ${expenseDocs.length} на суму ${Math.round(totalCost).toLocaleString('uk-UA')} грн за ${Math.round((now.getTime() - start.getTime()) / DAY_MS)} днів
  сповіщень: ${await notifications.countDocuments()} (документів: ${scan.documents}, ТО: ${scan.maintenance})`);

  await app.close();
}

seed()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
