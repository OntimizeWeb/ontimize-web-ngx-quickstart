import { Component, ViewEncapsulation } from '@angular/core';
import { OntimizeService, OTranslateService } from 'ontimize-web-ngx';
import { PieChartConfiguration } from 'ontimize-web-ngx-charts';
import { OReportStoreService } from 'ontimize-web-ngx-report';
import { OReportStoreParamValue } from 'ontimize-web-ngx-report/lib/types/report-store-param.type';

import { Constants } from '../../../shared/constant';

interface BalancePoint {
  name: Date;
  value: number;
}

@Component({
  selector: 'accounts-detail',
  styleUrls: ['./accounts-detail.component.scss'],
  templateUrl: './accounts-detail.component.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class.accounts-detail]': 'true'
  }
})
export class AccountsDetailComponent {

  private static readonly MOVEMENT_TYPE_LABELS: Record<number, string> = {
    1: 'Transfer',
    2: 'Automatic Cash',
    3: 'Salary',
    4: 'Direct debit',
    5: 'Banking fees'
  };

  public readonly realFormat = { grouping: true, minDecimalDigits: 2, maxDecimalDigits: 2 };

  /** Pie chart color scheme */
  public scheme;
  /** Balance evolution chart color scheme */
  public readonly balanceScheme = { domain: [Constants.THEME.primary] };

  public formLabel: string;
  public avgBalance: number;

  /** Balance evolution series, in ngx-charts format */
  public balanceData: { name: string, series: BalancePoint[] }[] = [];

  public movementTypesChartParams: PieChartConfiguration;

  public id: string;

  public mov_date: Date;
  public mov_type: number;
  public last_mov: number;

  constructor(
    private readonly ontimizeService: OntimizeService,
    private readonly translateService: OTranslateService,
    private readonly reportStoreService: OReportStoreService
  ) {
    const splitColor = Constants.THEME.primary.replace('#', '').match(/.{1,2}/g).map(hex => parseInt(hex, 16));
    this.scheme = { domain: [Constants.THEME.accent, '#eeeeee', '#c5c5c5', 'rgba(' + splitColor[0] + ', ' + splitColor[1] + ', ' + splitColor[2] + ', 0.3)'] };
    this._configurePieChart();
  }

  public get movementTypeLabel(): string {
    return AccountsDetailComponent.MOVEMENT_TYPE_LABELS[this.mov_type] ?? '';
  }

  /** Balance chart X axis ticks: short month and year in the current language */
  public readonly formatChartDate = (value: any): string =>
    new Intl.DateTimeFormat(this.translateService.getCurrentLang(), { month: 'short', year: '2-digit' }).format(new Date(value));

  /** Balance chart Y axis ticks: amount without decimals */
  public readonly formatChartAmount = (value: number): string =>
    new Intl.NumberFormat(this.translateService.getCurrentLang(), { maximumFractionDigits: 0 }).format(value) + ' €';

  public onFormDataLoaded(data: any): void {
    this.formLabel = data.ACCOUNTTYP;
    this.id = data.ACCOUNTID;

    this.ontimizeService.configureService(this.ontimizeService.getDefaultServiceConfiguration('movements'));
    if (data.hasOwnProperty('ACCOUNTID') && this.ontimizeService !== null) {
      const filter = {
        ACCOUNTID: data.ACCOUNTID
      };
      const columns = ['MOVEMENT', 'DATE_', 'MOVEMENTTYPEID'];
      this.ontimizeService.query(filter, columns, 'movement', { ACCOUNTID: 4 }).subscribe(resp => {
        if (resp.code === 0) {
          this.processMovements(resp.data);
        } else {
          console.error(resp);
        }
      });
    }
  }

  private processMovements(data: any[]): void {
    this.balanceData = [];
    if (!data?.length) {
      return;
    }
    const movements = [...data].sort((a, b) => a.DATE_ - b.DATE_);

    const lastMovement = movements[movements.length - 1];
    this.mov_date = lastMovement.DATE_;
    this.mov_type = lastMovement.MOVEMENTTYPEID;
    this.last_mov = lastMovement.MOVEMENT;

    const series: BalancePoint[] = [];
    let balance = 0;
    let balanceSum = 0;
    movements.forEach((item: any, i: number) => {
      balance = i === 0 ? item.MOVEMENT : this._increment(balance, item.MOVEMENT);
      balanceSum += balance;
      series.push({ name: new Date(item.DATE_), value: balance });
    });

    this.avgBalance = balanceSum / movements.length;
    this.balanceData = [{ name: this.translateService.get('BALANCE'), series }];
  }

  private _increment(val1: number, val2: number): number {
    return (parseInt(Number(val1 * 100).toFixed(2)) + parseInt(Number(val2 * 100).toFixed(2))) / 100;
  }

  private _configurePieChart(): void {
    this.movementTypesChartParams = new PieChartConfiguration();
  }

  getParameters(): Array<OReportStoreParamValue> {
    const params: Array<OReportStoreParamValue> = [
      {
        'name': 'id',
        'value': this.id
      }
    ];
    return params;
  }

  fillReport(e: Event) {
    this.reportStoreService.openFillReport("e34fd752-8093-4c86-a223-4004bc13ae0f", this.getParameters());
  }

}
